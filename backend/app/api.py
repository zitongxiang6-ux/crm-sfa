from __future__ import annotations

from datetime import datetime, timezone
from decimal import Decimal
from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.auth import (
    create_access_token,
    hash_password,
    password_needs_upgrade,
    verify_password,
)
from app.core.config import settings
from app.db.session import get_db
from app.models import (
    Customer,
    Department,
    ExhibitionEvent,
    FollowUp,
    Lead,
    Opportunity,
    PotentialCustomer,
    ProjectRegistration,
    Role,
    User,
)
from app.schemas import (
    AiQueryRequest,
    ApiResponse,
    CustomerConvertRequest,
    CustomerUpdate,
    DepartmentCreate,
    EmployeeCreate,
    EmployeeUpdate,
    ExhibitionEventCreate,
    ExhibitionEventUpdate,
    FollowUpCreate,
    LeadRead,
    LeadUpdate,
    LoginRequest,
    ManualLeadCreate,
    OpportunityStageChangeRequest,
    ProjectRegistrationCreate,
    ProjectRegistrationRead,
    ReviewRegistrationRequest,
    RoleCreate,
    ScanLeadCreate,
)
from app.services import (
    ai_status_for_lead,
    approve_registration,
    assign_manager,
    audit_log,
    check_registration_duplicates,
    ensure_system_identity,
    get_or_create_demo_tenant,
    match_region,
    project_fingerprint,
    quality_for_lead,
    reject_registration_to_potential_customer,
    resolve_tenant_id,
    SYSTEM_MENU_PERMISSIONS,
)

router = APIRouter(prefix="/api/v1")


def model_dict(model: Any) -> dict[str, Any]:
    return {column.key: getattr(model, column.key) for column in model.__mapper__.columns}


def decimal_to_float(value: Decimal | None) -> float | None:
    return float(value) if value is not None else None


OPPORTUNITY_STAGE_PROBABILITIES: dict[str, Decimal] = {
    "registration_approved": Decimal("0.20"),
    "needs_confirmed": Decimal("0.30"),
    "solution_design": Decimal("0.45"),
    "solution_confirmed": Decimal("0.60"),
    "quoted": Decimal("0.70"),
    "negotiating": Decimal("0.80"),
    "contract_ready": Decimal("0.90"),
}

EVENT_STATUSES = {"scheduled", "active", "paused", "ended"}

AI_STOP_WORDS = {
    "查询",
    "查找",
    "查一下",
    "帮我",
    "看看",
    "哪些",
    "所有",
    "列表",
    "线索",
    "客户",
    "合作客户",
    "潜在客户",
    "项目",
    "有项目",
    "没有项目",
    "多少",
    "几个",
    "数量",
    "的",
    "和",
    "及",
    "以及",
}


def parse_ai_query(query: str) -> dict[str, Any]:
    normalized = query.strip()
    target = "all"
    if "线索" in normalized and "客户" not in normalized:
        target = "leads"
    elif "客户" in normalized and "线索" not in normalized:
        target = "customers"

    lead_status: str | None = None
    if "新线索" in normalized:
        lead_status = "new"
    elif "已转商机" in normalized or "转商机" in normalized:
        lead_status = "converted_to_opportunity"
    elif "潜在" in normalized:
        lead_status = "potential_customer"
    elif "识别到项目" in normalized or "项目线索" in normalized or "有项目" in normalized:
        lead_status = "project_identified"

    customer_status: str | None = None
    if "有效" in normalized or "合作" in normalized:
        customer_status = "active"

    keyword = normalized
    for word in AI_STOP_WORDS:
        keyword = keyword.replace(word, " ")
    keyword = " ".join(keyword.split())
    if len(keyword) < 2:
        keyword = ""

    return {
        "target": target,
        "keyword": keyword,
        "lead_status": lead_status,
        "customer_status": customer_status,
        "has_project": "有项目" in normalized or "项目线索" in normalized,
        "count_only": any(word in normalized for word in ["多少", "几个", "数量"]),
        "limit": 8,
    }


def text_contains_keyword(values: list[Any], keyword: str) -> bool:
    if not keyword:
        return True
    return keyword.lower() in " ".join(str(value or "") for value in values).lower()


def lead_matches_ai_intent(lead: Lead, intent: dict[str, Any]) -> bool:
    if (
        intent["lead_status"]
        and lead.ai_status != intent["lead_status"]
        and lead.manual_status != intent["lead_status"]
    ):
        return False
    if intent["has_project"] and not (lead.has_project or lead.ai_status == "project_identified"):
        return False
    return text_contains_keyword(
        [
            lead.contact_name,
            lead.contact_phone,
            lead.company_name,
            lead.company_address,
            lead.project_name,
            lead.project_address,
            lead.contractor_name,
        ],
        intent["keyword"],
    )


def customer_matches_ai_intent(customer: Customer, intent: dict[str, Any]) -> bool:
    if intent["customer_status"] and customer.cooperation_status != intent["customer_status"]:
        return False
    return text_contains_keyword(
        [
            customer.name,
            customer.short_name,
            customer.company_address,
            customer.contact_name,
            customer.contact_phone,
            customer.owner_name,
        ],
        intent["keyword"],
    )


def get_tenant_event_or_404(db: Session, tenant_id: UUID, event_id: UUID) -> ExhibitionEvent:
    event = db.get(ExhibitionEvent, event_id)
    if not event or event.tenant_id != tenant_id:
        raise HTTPException(status_code=404, detail="exhibition event not found")
    return event


def validate_event_status(status: str) -> str:
    if status not in EVENT_STATUSES:
        raise HTTPException(status_code=400, detail=f"invalid event status: {status}")
    return status


def create_lead_record(
    db: Session,
    *,
    tenant_id: UUID,
    payload: ScanLeadCreate | ManualLeadCreate,
    source: str,
    event: ExhibitionEvent | None = None,
) -> Lead:
    region = match_region(db, tenant_id, payload.company_address)
    region_id = region.id if region else event.default_region_id if event else None
    owner_id = assign_manager(db, tenant_id, region_id)
    lead = Lead(
        tenant_id=tenant_id,
        source=source,
        exhibition_event_id=event.id if event else None,
        qr_scan_id=f"{source}-{datetime.now(timezone.utc).timestamp()}",
        region_id=region_id,
        owner_id=owner_id,
        assigned_manager_id=owner_id,
        assigned_at=datetime.now(timezone.utc) if owner_id else None,
        assignment_reason="Matched by company location and round-robin region manager.",
        contact_name=payload.contact_name,
        contact_phone=payload.contact_phone,
        company_name=payload.company_name,
        company_address=payload.company_address,
        has_project=payload.has_project,
        project_name=payload.project_name,
        project_address=payload.project_address,
        contractor_name=payload.contractor_name,
        official_tender_url=payload.official_tender_url,
        budget_amount=payload.budget_amount,
        ai_status=ai_status_for_lead(
            payload.has_project,
            payload.project_address,
            payload.budget_amount,
        ),
        manual_status="new",
        quality_score=quality_for_lead(
            payload.has_project,
            payload.project_address,
            payload.budget_amount,
        ),
    )
    db.add(lead)
    return lead


def user_payload(db: Session, user: User) -> dict[str, Any]:
    roles = []
    if user.role_ids:
        role_uuids = []
        for role_id in user.role_ids:
            try:
                role_uuids.append(UUID(role_id))
            except (TypeError, ValueError):
                continue
        if role_uuids:
            roles = db.scalars(
                select(Role).where(Role.tenant_id == user.tenant_id, Role.id.in_(role_uuids))
            ).all()
    department = db.get(Department, user.department_id) if user.department_id else None
    data = model_dict(user)
    data["department"] = model_dict(department) if department else None
    data["roles"] = [model_dict(role) for role in roles]
    data["menu_permissions"] = sorted(
        {permission for role in roles for permission in (role.menu_permissions or [])}
    )
    data.pop("password", None)
    return data


def validate_employee_relations(
    db: Session, tenant_id: UUID, department_id: UUID | None, role_ids: list[str]
) -> None:
    if department_id:
        department = db.get(Department, department_id)
        if not department or department.tenant_id != tenant_id or department.status != "active":
            raise HTTPException(status_code=422, detail="请选择有效部门")
    parsed_role_ids = []
    try:
        parsed_role_ids = [UUID(role_id) for role_id in role_ids]
    except (TypeError, ValueError) as error:
        raise HTTPException(status_code=422, detail="角色数据无效") from error
    valid_role_count = db.scalar(
        select(func.count(Role.id)).where(
            Role.tenant_id == tenant_id,
            Role.id.in_(parsed_role_ids),
            Role.status == "active",
        )
    )
    if valid_role_count != len(set(parsed_role_ids)):
        raise HTTPException(status_code=422, detail="请选择有效角色")


@router.post("/auth/login", response_model=ApiResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> ApiResponse:
    tenant = get_or_create_demo_tenant(db)
    ensure_system_identity(db, tenant)
    db.flush()
    user = db.scalar(
        select(User).where(
            User.tenant_id == tenant.id,
            User.username == payload.username,
            User.status == "active",
        )
    )
    if not user or not verify_password(payload.password, user.password):
        raise HTTPException(status_code=401, detail="用户名或密码错误")
    if password_needs_upgrade(user.password):
        user.password = hash_password(payload.password)
    token, expires_in = create_access_token(user.id, user.tenant_id)
    db.commit()
    return ApiResponse(
        data={
            "access_token": token,
            "token_type": "bearer",
            "expires_in": expires_in,
            "user": user_payload(db, user),
        }
    )


@router.get("/auth/me", response_model=ApiResponse)
def current_user(request: Request, db: Session = Depends(get_db)) -> ApiResponse:
    user = db.get(User, UUID(request.state.user_id))
    if not user or user.status != "active":
        raise HTTPException(status_code=401, detail="登录状态已失效")
    return ApiResponse(data={"user": user_payload(db, user)})


@router.get("/system/departments", response_model=ApiResponse)
def list_departments(db: Session = Depends(get_db)) -> ApiResponse:
    tenant_id = resolve_tenant_id(db)
    rows = db.scalars(
        select(Department)
        .where(Department.tenant_id == tenant_id)
        .order_by(Department.created_at.desc())
    ).all()
    return ApiResponse(data=[model_dict(row) for row in rows])


@router.post("/system/departments", response_model=ApiResponse)
def create_department(payload: DepartmentCreate, db: Session = Depends(get_db)) -> ApiResponse:
    tenant_id = resolve_tenant_id(db)
    if db.scalar(
        select(Department).where(
            Department.tenant_id == tenant_id, Department.name == payload.name
        )
    ):
        raise HTTPException(status_code=409, detail="部门名称已存在")
    if payload.parent_id:
        parent = db.get(Department, payload.parent_id)
        if not parent or parent.tenant_id != tenant_id:
            raise HTTPException(status_code=422, detail="上级部门无效")
    row = Department(tenant_id=tenant_id, **payload.model_dump())
    db.add(row)
    db.commit()
    db.refresh(row)
    return ApiResponse(data=model_dict(row))


@router.patch("/system/departments/{department_id}", response_model=ApiResponse)
def update_department(
    department_id: UUID, payload: DepartmentCreate, db: Session = Depends(get_db)
) -> ApiResponse:
    tenant_id = resolve_tenant_id(db)
    row = db.get(Department, department_id)
    if not row or row.tenant_id != tenant_id:
        raise HTTPException(status_code=404, detail="department not found")
    if payload.parent_id == department_id:
        raise HTTPException(status_code=422, detail="部门不能选择自己作为上级")
    duplicate = db.scalar(
        select(Department).where(
            Department.tenant_id == tenant_id,
            Department.name == payload.name,
            Department.id != department_id,
        )
    )
    if duplicate:
        raise HTTPException(status_code=409, detail="部门名称已存在")
    for key, value in payload.model_dump().items():
        setattr(row, key, value)
    db.commit()
    db.refresh(row)
    return ApiResponse(data=model_dict(row))


@router.get("/system/roles", response_model=ApiResponse)
def list_roles(db: Session = Depends(get_db)) -> ApiResponse:
    tenant_id = resolve_tenant_id(db)
    rows = db.scalars(
        select(Role).where(Role.tenant_id == tenant_id).order_by(Role.created_at.desc())
    ).all()
    return ApiResponse(data=[model_dict(row) for row in rows])


@router.post("/system/roles", response_model=ApiResponse)
def create_role(payload: RoleCreate, db: Session = Depends(get_db)) -> ApiResponse:
    tenant_id = resolve_tenant_id(db)
    if payload.code == "admin":
        raise HTTPException(status_code=409, detail="admin 是系统内置角色编码")
    if db.scalar(select(Role).where(Role.tenant_id == tenant_id, Role.code == payload.code)):
        raise HTTPException(status_code=409, detail="角色编码已存在")
    invalid_permissions = set(payload.menu_permissions) - set(SYSTEM_MENU_PERMISSIONS)
    if invalid_permissions:
        raise HTTPException(status_code=422, detail="存在无效菜单权限")
    row = Role(tenant_id=tenant_id, **payload.model_dump())
    db.add(row)
    db.commit()
    db.refresh(row)
    return ApiResponse(data=model_dict(row))


@router.patch("/system/roles/{role_id}", response_model=ApiResponse)
def update_role(role_id: UUID, payload: RoleCreate, db: Session = Depends(get_db)) -> ApiResponse:
    tenant_id = resolve_tenant_id(db)
    row = db.get(Role, role_id)
    if not row or row.tenant_id != tenant_id:
        raise HTTPException(status_code=404, detail="role not found")
    if row.code == "admin":
        raise HTTPException(status_code=403, detail="系统管理员角色不允许修改")
    duplicate = db.scalar(
        select(Role).where(
            Role.tenant_id == tenant_id, Role.code == payload.code, Role.id != role_id
        )
    )
    if duplicate:
        raise HTTPException(status_code=409, detail="角色编码已存在")
    invalid_permissions = set(payload.menu_permissions) - set(SYSTEM_MENU_PERMISSIONS)
    if invalid_permissions:
        raise HTTPException(status_code=422, detail="存在无效菜单权限")
    for key, value in payload.model_dump().items():
        setattr(row, key, value)
    db.commit()
    db.refresh(row)
    return ApiResponse(data=model_dict(row))


@router.get("/system/employees", response_model=ApiResponse)
def list_employees(db: Session = Depends(get_db)) -> ApiResponse:
    tenant_id = resolve_tenant_id(db)
    rows = db.scalars(
        select(User).where(User.tenant_id == tenant_id).order_by(User.created_at.desc())
    ).all()
    return ApiResponse(data=[user_payload(db, row) for row in rows])


@router.post("/system/employees", response_model=ApiResponse)
def create_employee(payload: EmployeeCreate, db: Session = Depends(get_db)) -> ApiResponse:
    tenant_id = resolve_tenant_id(db)
    if db.scalar(
        select(User).where(User.tenant_id == tenant_id, User.username == payload.username)
    ):
        raise HTTPException(status_code=409, detail="登录账号已存在")
    validate_employee_relations(db, tenant_id, payload.department_id, payload.role_ids)
    values = payload.model_dump()
    values["password"] = hash_password(values["password"])
    row = User(tenant_id=tenant_id, role="employee", **values)
    db.add(row)
    db.commit()
    db.refresh(row)
    return ApiResponse(data=user_payload(db, row))


@router.patch("/system/employees/{employee_id}", response_model=ApiResponse)
def update_employee(
    employee_id: UUID, payload: EmployeeUpdate, db: Session = Depends(get_db)
) -> ApiResponse:
    tenant_id = resolve_tenant_id(db)
    row = db.get(User, employee_id)
    if not row or row.tenant_id != tenant_id:
        raise HTTPException(status_code=404, detail="employee not found")
    if row.role == "admin":
        raise HTTPException(status_code=403, detail="内置管理员账号不允许修改")
    duplicate = db.scalar(
        select(User).where(
            User.tenant_id == tenant_id,
            User.username == payload.username,
            User.id != employee_id,
        )
    )
    if duplicate:
        raise HTTPException(status_code=409, detail="登录账号已存在")
    validate_employee_relations(db, tenant_id, payload.department_id, payload.role_ids)
    values = payload.model_dump()
    password = values.pop("password", None)
    if password:
        row.password = hash_password(password)
    for key, value in values.items():
        setattr(row, key, value)
    db.commit()
    db.refresh(row)
    return ApiResponse(data=user_payload(db, row))


@router.post("/dev/seed", response_model=ApiResponse)
def seed_demo_data(db: Session = Depends(get_db)) -> ApiResponse:
    tenant = get_or_create_demo_tenant(db)
    events = db.scalars(
        select(ExhibitionEvent)
        .where(ExhibitionEvent.tenant_id == tenant.id)
        .order_by(ExhibitionEvent.created_at.desc())
    ).all()
    return ApiResponse(
        data={
            "tenant_id": str(tenant.id),
            "tenant_name": tenant.name,
            "default_event_id": str(events[0].id) if events else None,
        }
    )


@router.get("/exhibition-events", response_model=ApiResponse)
def list_exhibition_events(db: Session = Depends(get_db)) -> ApiResponse:
    tenant_id = resolve_tenant_id(db)
    events = db.scalars(
        select(ExhibitionEvent)
        .where(ExhibitionEvent.tenant_id == tenant_id)
        .order_by(ExhibitionEvent.created_at.desc())
    ).all()
    return ApiResponse(data=[model_dict(event) for event in events])


@router.post("/exhibition-events", response_model=ApiResponse)
def create_exhibition_event(
    payload: ExhibitionEventCreate,
    db: Session = Depends(get_db),
) -> ApiResponse:
    tenant_id = resolve_tenant_id(db)
    event_data = payload.model_dump()
    event_data["status"] = validate_event_status(event_data["status"])
    event = ExhibitionEvent(tenant_id=tenant_id, **event_data)
    db.add(event)
    db.flush()
    audit_log(
        db,
        tenant_id=tenant_id,
        action="create_exhibition_event",
        target_type="exhibition_event",
        target_id=event.id,
        after_data={"name": event.name},
    )
    db.commit()
    db.refresh(event)
    return ApiResponse(data=model_dict(event))


@router.patch("/exhibition-events/{event_id}", response_model=ApiResponse)
def update_exhibition_event(
    event_id: UUID,
    payload: ExhibitionEventUpdate,
    db: Session = Depends(get_db),
) -> ApiResponse:
    tenant_id = resolve_tenant_id(db)
    event = get_tenant_event_or_404(db, tenant_id, event_id)
    before_data = model_dict(event)
    for key, value in payload.model_dump(exclude_unset=True).items():
        if key == "status" and value is not None:
            value = validate_event_status(value)
        setattr(event, key, value)
    audit_log(
        db,
        tenant_id=tenant_id,
        action="update_exhibition_event",
        target_type="exhibition_event",
        target_id=event.id,
        before_data={"name": before_data.get("name"), "status": before_data.get("status")},
        after_data={"name": event.name, "status": event.status},
    )
    db.commit()
    db.refresh(event)
    return ApiResponse(data=model_dict(event))


@router.delete("/exhibition-events/{event_id}", response_model=ApiResponse)
def delete_exhibition_event(event_id: UUID, db: Session = Depends(get_db)) -> ApiResponse:
    tenant_id = resolve_tenant_id(db)
    event = get_tenant_event_or_404(db, tenant_id, event_id)
    before_data = {"name": event.name, "status": event.status}
    db.delete(event)
    audit_log(
        db,
        tenant_id=tenant_id,
        action="delete_exhibition_event",
        target_type="exhibition_event",
        target_id=event_id,
        before_data=before_data,
    )
    db.commit()
    return ApiResponse(data={"deleted": True, "event_id": str(event_id)})


@router.get("/exhibition-events/{event_id}/qr", response_model=ApiResponse)
def get_exhibition_event_qr(event_id: UUID, db: Session = Depends(get_db)) -> ApiResponse:
    tenant_id = resolve_tenant_id(db)
    event = get_tenant_event_or_404(db, tenant_id, event_id)

    scan_path = f"/scan/{event.id}"
    scan_url = f"{settings.web_public_base_url.rstrip('/')}{scan_path}"
    return ApiResponse(
        data={
            "event_id": str(event.id),
            "event_name": event.name,
            "scan_path": scan_path,
            "scan_url": scan_url,
            "qr_payload": scan_url,
        }
    )


@router.get("/public/exhibition-events/{event_id}", response_model=ApiResponse)
def get_public_exhibition_event(event_id: UUID, db: Session = Depends(get_db)) -> ApiResponse:
    tenant_id = resolve_tenant_id(db)
    event = get_tenant_event_or_404(db, tenant_id, event_id)
    return ApiResponse(data=model_dict(event))


@router.post("/public/exhibition-events/{event_id}/scan-leads", response_model=ApiResponse)
def create_scan_lead(
    event_id: UUID,
    payload: ScanLeadCreate,
    db: Session = Depends(get_db),
) -> ApiResponse:
    tenant_id = resolve_tenant_id(db)
    event = get_tenant_event_or_404(db, tenant_id, event_id)

    lead = create_lead_record(
        db, tenant_id=tenant_id, payload=payload, source="exhibition_retained_file", event=event
    )
    db.flush()
    audit_log(
        db,
        tenant_id=tenant_id,
        action="create_lead_from_exhibition_scan",
        target_type="lead",
        target_id=lead.id,
        after_data={
            "owner_id": str(lead.owner_id) if lead.owner_id else None,
            "ai_status": lead.ai_status,
        },
    )
    db.commit()
    db.refresh(lead)
    return ApiResponse(data=LeadRead.model_validate(lead))


@router.post("/leads", response_model=ApiResponse)
def create_manual_lead(
    payload: ManualLeadCreate,
    db: Session = Depends(get_db),
) -> ApiResponse:
    tenant_id = resolve_tenant_id(db)
    lead = create_lead_record(db, tenant_id=tenant_id, payload=payload, source=payload.source)
    db.flush()
    audit_log(
        db,
        tenant_id=tenant_id,
        action="create_manual_lead",
        target_type="lead",
        target_id=lead.id,
        after_data={
            "owner_id": str(lead.owner_id) if lead.owner_id else None,
            "ai_status": lead.ai_status,
        },
    )
    db.commit()
    db.refresh(lead)
    return ApiResponse(data=LeadRead.model_validate(lead))


@router.get("/leads", response_model=ApiResponse)
def list_leads(db: Session = Depends(get_db)) -> ApiResponse:
    tenant_id = resolve_tenant_id(db)
    leads = db.scalars(
        select(Lead).where(Lead.tenant_id == tenant_id).order_by(Lead.created_at.desc())
    ).all()
    return ApiResponse(data=[LeadRead.model_validate(item) for item in leads])


@router.get("/leads/{lead_id}", response_model=ApiResponse)
def get_lead(lead_id: UUID, db: Session = Depends(get_db)) -> ApiResponse:
    tenant_id = resolve_tenant_id(db)
    lead = db.get(Lead, lead_id)
    if not lead or lead.tenant_id != tenant_id:
        raise HTTPException(status_code=404, detail="lead not found")
    return ApiResponse(data=LeadRead.model_validate(lead))


@router.patch("/leads/{lead_id}", response_model=ApiResponse)
def update_lead(lead_id: UUID, payload: LeadUpdate, db: Session = Depends(get_db)) -> ApiResponse:
    tenant_id = resolve_tenant_id(db)
    lead = db.get(Lead, lead_id)
    if not lead or lead.tenant_id != tenant_id:
        raise HTTPException(status_code=404, detail="lead not found")
    before_data = {"company_name": lead.company_name, "manual_status": lead.manual_status}
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(lead, key, value)
    lead.ai_status = ai_status_for_lead(lead.has_project, lead.project_address, lead.budget_amount)
    lead.quality_score = quality_for_lead(
        lead.has_project, lead.project_address, lead.budget_amount
    )
    audit_log(
        db,
        tenant_id=tenant_id,
        action="update_lead",
        target_type="lead",
        target_id=lead.id,
        before_data=before_data,
        after_data={"company_name": lead.company_name, "ai_status": lead.ai_status},
    )
    db.commit()
    db.refresh(lead)
    return ApiResponse(data=LeadRead.model_validate(lead))


@router.delete("/leads/{lead_id}", response_model=ApiResponse)
def delete_lead(lead_id: UUID, db: Session = Depends(get_db)) -> ApiResponse:
    tenant_id = resolve_tenant_id(db)
    lead = db.get(Lead, lead_id)
    if not lead or lead.tenant_id != tenant_id:
        raise HTTPException(status_code=404, detail="lead not found")
    before_data = {"company_name": lead.company_name, "contact_phone": lead.contact_phone}
    db.delete(lead)
    audit_log(
        db,
        tenant_id=tenant_id,
        action="delete_lead",
        target_type="lead",
        target_id=lead_id,
        before_data=before_data,
    )
    db.commit()
    return ApiResponse(data={"deleted": True, "lead_id": str(lead_id)})


@router.post("/leads/{lead_id}/follow-ups", response_model=ApiResponse)
def create_follow_up(
    lead_id: UUID,
    payload: FollowUpCreate,
    db: Session = Depends(get_db),
) -> ApiResponse:
    tenant_id = resolve_tenant_id(db)
    lead = db.get(Lead, lead_id)
    if not lead or lead.tenant_id != tenant_id:
        raise HTTPException(status_code=404, detail="lead not found")

    follow_up = FollowUp(
        tenant_id=tenant_id,
        target_type="lead",
        target_id=lead.id,
        owner_id=lead.owner_id,
        **payload.model_dump(),
    )
    lead.next_follow_up_at = payload.next_follow_up_at
    db.add(follow_up)
    db.flush()
    audit_log(
        db,
        tenant_id=tenant_id,
        action="create_follow_up",
        target_type="lead",
        target_id=lead.id,
        after_data={"summary": payload.summary, "next_action": payload.next_action},
    )
    db.commit()
    db.refresh(follow_up)
    return ApiResponse(data=model_dict(follow_up))


@router.get("/leads/{lead_id}/follow-ups", response_model=ApiResponse)
def list_lead_follow_ups(lead_id: UUID, db: Session = Depends(get_db)) -> ApiResponse:
    tenant_id = resolve_tenant_id(db)
    lead = db.get(Lead, lead_id)
    if not lead or lead.tenant_id != tenant_id:
        raise HTTPException(status_code=404, detail="lead not found")
    rows = db.scalars(
        select(FollowUp)
        .where(
            FollowUp.tenant_id == tenant_id,
            FollowUp.target_type == "lead",
            FollowUp.target_id == lead.id,
        )
        .order_by(FollowUp.created_at.desc())
    ).all()
    return ApiResponse(data=[model_dict(item) for item in rows])


@router.post("/leads/{lead_id}/project-registrations", response_model=ApiResponse)
def create_project_registration(
    lead_id: UUID,
    payload: ProjectRegistrationCreate,
    db: Session = Depends(get_db),
) -> ApiResponse:
    tenant_id = resolve_tenant_id(db)
    lead = db.get(Lead, lead_id)
    if not lead or lead.tenant_id != tenant_id:
        raise HTTPException(status_code=404, detail="lead not found")

    registration = ProjectRegistration(
        tenant_id=tenant_id,
        lead_id=lead.id,
        region_id=lead.region_id,
        owner_id=lead.owner_id,
        project_fingerprint=project_fingerprint(
            payload.project_name,
            payload.project_address,
            payload.contractor_name,
        ),
        **payload.model_dump(),
    )
    db.add(registration)
    db.flush()
    check_registration_duplicates(db, tenant_id, registration)
    audit_log(
        db,
        tenant_id=tenant_id,
        action="create_project_registration",
        target_type="project_registration",
        target_id=registration.id,
        after_data={"project_name": registration.project_name},
    )
    db.commit()
    db.refresh(registration)
    return ApiResponse(data=ProjectRegistrationRead.model_validate(registration))


@router.get("/project-registrations", response_model=ApiResponse)
def list_project_registrations(db: Session = Depends(get_db)) -> ApiResponse:
    tenant_id = resolve_tenant_id(db)
    rows = db.scalars(
        select(ProjectRegistration)
        .where(ProjectRegistration.tenant_id == tenant_id)
        .order_by(ProjectRegistration.created_at.desc())
    ).all()
    return ApiResponse(data=[ProjectRegistrationRead.model_validate(item) for item in rows])


@router.post("/project-registrations/{registration_id}/submit", response_model=ApiResponse)
def submit_project_registration(
    registration_id: UUID, db: Session = Depends(get_db)
) -> ApiResponse:
    tenant_id = resolve_tenant_id(db)
    registration = db.get(ProjectRegistration, registration_id)
    if not registration or registration.tenant_id != tenant_id:
        raise HTTPException(status_code=404, detail="project registration not found")
    registration.status = "submitted"
    registration.submitted_at = datetime.now(timezone.utc)
    check_registration_duplicates(db, tenant_id, registration)
    audit_log(
        db,
        tenant_id=tenant_id,
        action="submit_project_registration",
        target_type="project_registration",
        target_id=registration.id,
    )
    db.commit()
    db.refresh(registration)
    return ApiResponse(data=ProjectRegistrationRead.model_validate(registration))


@router.post(
    "/project-registrations/{registration_id}/check-duplicates", response_model=ApiResponse
)
def check_duplicates(registration_id: UUID, db: Session = Depends(get_db)) -> ApiResponse:
    tenant_id = resolve_tenant_id(db)
    registration = db.get(ProjectRegistration, registration_id)
    if not registration or registration.tenant_id != tenant_id:
        raise HTTPException(status_code=404, detail="project registration not found")
    result = check_registration_duplicates(db, tenant_id, registration)
    db.commit()
    return ApiResponse(data=result)


@router.post("/project-registrations/{registration_id}/review", response_model=ApiResponse)
def review_registration(
    registration_id: UUID,
    payload: ReviewRegistrationRequest,
    db: Session = Depends(get_db),
) -> ApiResponse:
    tenant_id = resolve_tenant_id(db)
    registration = db.get(ProjectRegistration, registration_id)
    if not registration or registration.tenant_id != tenant_id:
        raise HTTPException(status_code=404, detail="project registration not found")

    if payload.decision == "approved":
        result: Any = approve_registration(db, tenant_id, registration)
        action = "approve_project_registration"
    elif payload.decision == "rejected":
        result = reject_registration_to_potential_customer(
            db, tenant_id, registration, payload.comment
        )
        action = "reject_project_registration"
    else:
        raise HTTPException(status_code=400, detail="decision must be approved or rejected")

    audit_log(
        db,
        tenant_id=tenant_id,
        action=action,
        target_type="project_registration",
        target_id=registration.id,
        after_data={"decision": payload.decision, "comment": payload.comment},
    )
    db.commit()
    db.refresh(result)
    return ApiResponse(data=model_dict(result))


@router.get("/potential-customers", response_model=ApiResponse)
def list_potential_customers(db: Session = Depends(get_db)) -> ApiResponse:
    tenant_id = resolve_tenant_id(db)
    rows = db.scalars(
        select(PotentialCustomer)
        .where(PotentialCustomer.tenant_id == tenant_id)
        .order_by(PotentialCustomer.created_at.desc())
    ).all()
    return ApiResponse(data=[model_dict(item) for item in rows])


@router.get("/opportunities", response_model=ApiResponse)
def list_opportunities(db: Session = Depends(get_db)) -> ApiResponse:
    tenant_id = resolve_tenant_id(db)
    rows = db.scalars(
        select(Opportunity)
        .where(Opportunity.tenant_id == tenant_id)
        .order_by(Opportunity.created_at.desc())
    ).all()
    return ApiResponse(data=[model_dict(item) for item in rows])


@router.post("/opportunities/{opportunity_id}/change-stage", response_model=ApiResponse)
def change_opportunity_stage(
    opportunity_id: UUID,
    payload: OpportunityStageChangeRequest,
    db: Session = Depends(get_db),
) -> ApiResponse:
    tenant_id = resolve_tenant_id(db)
    opportunity = db.get(Opportunity, opportunity_id)
    if not opportunity or opportunity.tenant_id != tenant_id:
        raise HTTPException(status_code=404, detail="opportunity not found")
    if payload.stage not in OPPORTUNITY_STAGE_PROBABILITIES:
        raise HTTPException(status_code=400, detail="unsupported opportunity stage")

    opportunity.stage = payload.stage
    opportunity.probability = OPPORTUNITY_STAGE_PROBABILITIES[payload.stage]
    opportunity.solution_confirmed = payload.stage in {
        "solution_confirmed",
        "quoted",
        "negotiating",
        "contract_ready",
    }
    opportunity.quote_status = (
        "quoted" if payload.stage in {"quoted", "negotiating", "contract_ready"} else None
    )
    opportunity.contract_ready = payload.stage == "contract_ready"
    audit_log(
        db,
        tenant_id=tenant_id,
        action="change_opportunity_stage",
        target_type="opportunity",
        target_id=opportunity.id,
        after_data={"stage": opportunity.stage, "probability": str(opportunity.probability)},
    )
    db.commit()
    db.refresh(opportunity)
    return ApiResponse(data=model_dict(opportunity))


@router.post("/opportunities/{opportunity_id}/convert-to-customer", response_model=ApiResponse)
def convert_opportunity_to_customer(
    opportunity_id: UUID,
    payload: CustomerConvertRequest,
    db: Session = Depends(get_db),
) -> ApiResponse:
    tenant_id = resolve_tenant_id(db)
    opportunity = db.get(Opportunity, opportunity_id)
    if not opportunity or opportunity.tenant_id != tenant_id:
        raise HTTPException(status_code=404, detail="opportunity not found")
    if opportunity.customer_id:
        customer = db.get(Customer, opportunity.customer_id)
        if not customer:
            raise HTTPException(status_code=404, detail="customer not found")
        return ApiResponse(data=model_dict(customer))
    if not opportunity.contract_ready and opportunity.stage != "contract_ready":
        raise HTTPException(
            status_code=400, detail="opportunity must be contract_ready before conversion"
        )

    lead = db.get(Lead, opportunity.lead_id) if opportunity.lead_id else None
    registration = (
        db.get(ProjectRegistration, opportunity.registration_id)
        if opportunity.registration_id
        else None
    )
    customer = Customer(
        tenant_id=tenant_id,
        owner_id=opportunity.owner_id,
        owner_name=payload.owner_name,
        name=payload.name,
        legal_representative=payload.legal_representative,
        short_name=payload.short_name,
        common_currency=payload.common_currency,
        registered_capital=payload.registered_capital,
        registered_capital_currency=payload.registered_capital_currency,
        contact_name=payload.contact_name,
        contact_title=payload.contact_title,
        contact_phone=payload.contact_phone,
        contact_email=payload.contact_email,
        contact_region=payload.contact_region,
        contact_detail_address=payload.contact_detail_address,
        registered_region=payload.registered_region,
        registered_detail_address=payload.registered_detail_address,
        business_license_url=payload.business_license_url,
        city=payload.contact_region,
        company_address=payload.contact_detail_address,
        created_from_lead_id=opportunity.lead_id,
        created_from_registration_id=opportunity.registration_id,
        created_from_opportunity_id=opportunity.id,
    )
    db.add(customer)
    db.flush()
    opportunity.customer_id = customer.id
    opportunity.stage = "won"
    opportunity.contract_ready = True
    if lead:
        lead.manual_status = "customer"
    if registration:
        registration.status = "approved"
    audit_log(
        db,
        tenant_id=tenant_id,
        action="convert_opportunity_to_customer",
        target_type="opportunity",
        target_id=opportunity.id,
        after_data={"customer_id": str(customer.id), "customer_name": customer.name},
    )
    db.commit()
    db.refresh(customer)
    return ApiResponse(data=model_dict(customer))


@router.get("/customers", response_model=ApiResponse)
def list_customers(db: Session = Depends(get_db)) -> ApiResponse:
    tenant_id = resolve_tenant_id(db)
    rows = db.scalars(
        select(Customer).where(Customer.tenant_id == tenant_id).order_by(Customer.created_at.desc())
    ).all()
    return ApiResponse(data=[model_dict(item) for item in rows])


@router.post("/ai/query", response_model=ApiResponse)
def ai_query(payload: AiQueryRequest, db: Session = Depends(get_db)) -> ApiResponse:
    tenant_id = resolve_tenant_id(db)
    intent = parse_ai_query(payload.query)
    limit = intent["limit"]

    lead_results: list[dict[str, Any]] = []
    customer_results: list[dict[str, Any]] = []

    if intent["target"] in {"all", "leads"}:
        leads = db.scalars(
            select(Lead).where(Lead.tenant_id == tenant_id).order_by(Lead.created_at.desc())
        ).all()
        matched_leads = [lead for lead in leads if lead_matches_ai_intent(lead, intent)]
        lead_results = [
            {
                "id": str(lead.id),
                "type": "lead",
                "title": lead.company_name,
                "subtitle": f"{lead.contact_name} / {lead.contact_phone}",
                "status": lead.ai_status,
                "status_label": lead.ai_status,
                "summary": lead.project_name or lead.company_address,
                "amount": decimal_to_float(lead.budget_amount),
            }
            for lead in matched_leads[:limit]
        ]
        intent["lead_total"] = len(matched_leads)

    if intent["target"] in {"all", "customers"}:
        customers = db.scalars(
            select(Customer)
            .where(Customer.tenant_id == tenant_id)
            .order_by(Customer.created_at.desc())
        ).all()
        matched_customers = [
            customer for customer in customers if customer_matches_ai_intent(customer, intent)
        ]
        customer_results = [
            {
                "id": str(customer.id),
                "type": "customer",
                "title": customer.name,
                "subtitle": customer.contact_name or customer.owner_name or "未填写联系人",
                "status": customer.cooperation_status,
                "status_label": customer.cooperation_status,
                "summary": customer.company_address or customer.contact_detail_address,
                "amount": decimal_to_float(customer.registered_capital),
            }
            for customer in matched_customers[:limit]
        ]
        intent["customer_total"] = len(matched_customers)

    result_parts: list[str] = []
    if intent["target"] in {"all", "leads"}:
        result_parts.append(f"线索 {intent.get('lead_total', 0)} 条")
    if intent["target"] in {"all", "customers"}:
        result_parts.append(f"客户 {intent.get('customer_total', 0)} 个")
    answer = f"我按你的问题检索到：{'，'.join(result_parts)}。"
    if not lead_results and not customer_results:
        answer += "当前没有匹配记录，可以换一个客户名称、城市、联系人或状态再查。"

    return ApiResponse(
        data={
            "answer": answer,
            "intent": intent,
            "results": lead_results + customer_results,
            "next_steps": [
                "后续接入大模型时，用 LLM 将自然语言转换为 intent JSON。",
                "保留当前白名单查询层，避免大模型直接拼 SQL。",
                "可以继续扩展到商机、项目报备和跟进记录查询。",
            ],
        }
    )


@router.patch("/customers/{customer_id}", response_model=ApiResponse)
def update_customer(
    customer_id: UUID, payload: CustomerUpdate, db: Session = Depends(get_db)
) -> ApiResponse:
    tenant_id = resolve_tenant_id(db)
    customer = db.get(Customer, customer_id)
    if not customer or customer.tenant_id != tenant_id:
        raise HTTPException(status_code=404, detail="customer not found")
    before_data = {"name": customer.name, "owner_name": customer.owner_name}
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(customer, key, value)
    if payload.contact_region is not None:
        customer.city = payload.contact_region
    if payload.contact_detail_address is not None:
        customer.company_address = payload.contact_detail_address
    audit_log(
        db,
        tenant_id=tenant_id,
        action="update_customer",
        target_type="customer",
        target_id=customer.id,
        before_data=before_data,
        after_data={"name": customer.name, "owner_name": customer.owner_name},
    )
    db.commit()
    db.refresh(customer)
    return ApiResponse(data=model_dict(customer))


@router.get("/customers/{customer_id}/lifecycle", response_model=ApiResponse)
def get_customer_lifecycle(customer_id: UUID, db: Session = Depends(get_db)) -> ApiResponse:
    tenant_id = resolve_tenant_id(db)
    customer = db.get(Customer, customer_id)
    if not customer or customer.tenant_id != tenant_id:
        raise HTTPException(status_code=404, detail="customer not found")

    items: list[dict[str, Any]] = [
        {
            "stage": "customer",
            "title": "转为客户",
            "status": customer.cooperation_status,
            "occurred_at": customer.created_at,
            "description": f"{customer.name} 已进入客户池",
        }
    ]
    if customer.created_from_lead_id:
        lead = db.get(Lead, customer.created_from_lead_id)
        if lead and lead.tenant_id == tenant_id:
            items.append(
                {
                    "stage": "lead",
                    "title": "线索创建",
                    "status": lead.manual_status,
                    "occurred_at": lead.created_at,
                    "description": f"{lead.company_name} / {lead.contact_name} / {lead.contact_phone}",
                }
            )
    if customer.created_from_registration_id:
        registration = db.get(ProjectRegistration, customer.created_from_registration_id)
        if registration and registration.tenant_id == tenant_id:
            items.append(
                {
                    "stage": "registration",
                    "title": "项目报备",
                    "status": registration.status,
                    "occurred_at": registration.submitted_at or registration.created_at,
                    "description": f"{registration.project_name} / {registration.contractor_name}",
                }
            )
    if customer.created_from_opportunity_id:
        opportunity = db.get(Opportunity, customer.created_from_opportunity_id)
        if opportunity and opportunity.tenant_id == tenant_id:
            items.append(
                {
                    "stage": "opportunity",
                    "title": "商机推进",
                    "status": opportunity.stage,
                    "occurred_at": opportunity.updated_at,
                    "description": f"{opportunity.name} / {opportunity.estimated_amount or 0}",
                }
            )

    items.sort(key=lambda item: item["occurred_at"] or datetime.min.replace(tzinfo=timezone.utc))
    return ApiResponse(data={"customer": model_dict(customer), "items": items})


@router.get("/dashboards/mvp-summary", response_model=ApiResponse)
def dashboard_summary(db: Session = Depends(get_db)) -> ApiResponse:
    tenant_id = resolve_tenant_id(db)

    def count(model: Any, *where: Any) -> int:
        return int(
            db.scalar(
                select(func.count()).select_from(model).where(model.tenant_id == tenant_id, *where)
            )
            or 0
        )

    submitted = count(ProjectRegistration, ProjectRegistration.status == "submitted")
    approved = count(ProjectRegistration, ProjectRegistration.status == "approved")
    total_registrations = count(ProjectRegistration)
    data = {
        "leads": count(Lead),
        "assigned_leads": count(Lead, Lead.owner_id.is_not(None)),
        "project_registrations": total_registrations,
        "pending_reviews": submitted,
        "approved_registrations": approved,
        "registration_pass_rate": round(approved / total_registrations, 2)
        if total_registrations
        else 0,
        "potential_customers": count(PotentialCustomer),
        "opportunities": count(Opportunity),
        "customers": count(Customer),
        "pipeline_amount": decimal_to_float(
            db.scalar(
                select(func.coalesce(func.sum(Opportunity.estimated_amount), 0)).where(
                    Opportunity.tenant_id == tenant_id
                )
            )
        ),
    }
    return ApiResponse(data=data)
