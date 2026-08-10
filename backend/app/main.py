from __future__ import annotations

from uuid import UUID

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import select

from app.api import router
from app.core.auth import TokenError, decode_access_token
from app.core.config import settings
from app.db.session import SessionLocal
from app.models import Role, User

app = FastAPI(title=settings.app_name, version="0.3.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


PERMISSION_PREFIXES = (
    ("/api/v1/system/employees", "settings.employees"),
    ("/api/v1/system/roles", "settings.roles"),
    ("/api/v1/system/departments", "settings.departments"),
    ("/api/v1/exhibition-events", "events"),
    ("/api/v1/leads", "leads"),
    ("/api/v1/project-registrations", "registrations"),
    ("/api/v1/opportunities", "opportunities"),
    ("/api/v1/potential-customers", "customers"),
    ("/api/v1/customers", "customers"),
    ("/api/v1/ai", "workbench"),
    ("/api/v1/dashboards", "workbench"),
)


def required_permission(path: str) -> str | None:
    return next(
        (permission for prefix, permission in PERMISSION_PREFIXES if path.startswith(prefix)),
        None,
    )


@app.middleware("http")
async def require_system_login(request: Request, call_next):
    path = request.url.path
    is_public = (
        request.method == "OPTIONS"
        or not path.startswith("/api/v1/")
        or path == "/api/v1/auth/login"
        or path.startswith("/api/v1/public/")
    )
    if is_public:
        return await call_next(request)

    authorization = request.headers.get("authorization", "")
    if not authorization.lower().startswith("bearer "):
        return JSONResponse(status_code=401, content={"detail": "请先登录系统"})

    try:
        payload = decode_access_token(authorization.split(" ", 1)[1].strip())
    except TokenError:
        return JSONResponse(status_code=401, content={"detail": "登录状态已失效，请重新登录"})

    with SessionLocal() as db:
        user = db.get(User, UUID(payload["sub"]))
        if (
            not user
            or user.status != "active"
            or str(user.tenant_id) != payload["tenant_id"]
        ):
            return JSONResponse(status_code=401, content={"detail": "账号不可用，请联系管理员"})

        permissions: set[str] = set()
        if user.role == "admin":
            permissions.add("*")
        elif user.role_ids:
            role_ids = []
            for role_id in user.role_ids:
                try:
                    role_ids.append(UUID(role_id))
                except (TypeError, ValueError):
                    continue
            if role_ids:
                roles = db.scalars(
                    select(Role).where(
                        Role.tenant_id == user.tenant_id,
                        Role.id.in_(role_ids),
                        Role.status == "active",
                    )
                ).all()
                permissions = {
                    permission
                    for role in roles
                    for permission in (role.menu_permissions or [])
                }

        permission = required_permission(path)
        employee_reference_access = (
            request.method == "GET"
            and permission in {"settings.roles", "settings.departments"}
            and "settings.employees" in permissions
        )
        if (
            permission
            and "*" not in permissions
            and permission not in permissions
            and not employee_reference_access
        ):
            return JSONResponse(status_code=403, content={"detail": "当前角色无此菜单权限"})

        request.state.user_id = str(user.id)
        request.state.tenant_id = str(user.tenant_id)
        request.state.menu_permissions = sorted(permissions)

    return await call_next(request)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "app": settings.app_name, "env": settings.app_env}


app.include_router(router)
