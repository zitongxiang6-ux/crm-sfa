from __future__ import annotations

import uuid

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision = "20260713_0004"
down_revision = "20260610_0003"
branch_labels = None
depends_on = None

MENU_PERMISSIONS = [
    "workbench",
    "events",
    "leads",
    "opportunities",
    "customers",
    "registrations",
    "settings.employees",
    "settings.roles",
    "settings.departments",
]


def base_columns() -> list[sa.Column]:
    return [
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("tenant_id", postgresql.UUID(as_uuid=True), nullable=False, index=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
    ]


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    user_columns = {column["name"] for column in inspector.get_columns("users")}
    if "username" not in user_columns:
        op.add_column("users", sa.Column("username", sa.Text(), nullable=True))
    if "password" not in user_columns:
        op.add_column("users", sa.Column("password", sa.Text(), nullable=True))
    if "department_id" not in user_columns:
        op.add_column(
            "users", sa.Column("department_id", postgresql.UUID(as_uuid=True), nullable=True)
        )
    if "role_ids" not in user_columns:
        op.add_column(
            "users",
            sa.Column(
                "role_ids",
                postgresql.JSONB(),
                nullable=False,
                server_default=sa.text("'[]'::jsonb"),
            ),
        )

    table_names = set(inspector.get_table_names())
    if "departments" not in table_names:
        op.create_table(
            "departments",
            *base_columns(),
            sa.Column("name", sa.Text(), nullable=False),
            sa.Column("parent_id", postgresql.UUID(as_uuid=True), nullable=True),
            sa.Column("manager_name", sa.Text(), nullable=True),
            sa.Column("status", sa.Text(), nullable=False, server_default="active"),
        )

    if "roles" not in table_names:
        op.create_table(
            "roles",
            *base_columns(),
            sa.Column("name", sa.Text(), nullable=False),
            sa.Column("code", sa.Text(), nullable=False),
            sa.Column("description", sa.Text(), nullable=True),
            sa.Column(
                "menu_permissions",
                postgresql.JSONB(),
                nullable=False,
                server_default=sa.text("'[]'::jsonb"),
            ),
            sa.Column("status", sa.Text(), nullable=False, server_default="active"),
        )

    tenant = bind.execute(sa.text("select id from tenants order by created_at limit 1")).first()
    if tenant:
        tenant_id = tenant[0]
        existing_admin = bind.execute(
            sa.text("select id from users where tenant_id = :tenant_id and username = 'admin'"),
            {"tenant_id": tenant_id},
        ).first()
        if existing_admin:
            return
        department_id = uuid.uuid4()
        role_id = uuid.uuid4()
        admin_id = uuid.uuid4()
        bind.execute(
            sa.text(
                "insert into departments (id, tenant_id, name, manager_name, status) "
                "values (:id, :tenant_id, :name, :manager_name, 'active')"
            ),
            {
                "id": department_id,
                "tenant_id": tenant_id,
                "name": "系统管理部",
                "manager_name": "admin",
            },
        )
        bind.execute(
            sa.text(
                "insert into roles (id, tenant_id, name, code, description, menu_permissions, status) "
                "values (:id, :tenant_id, :name, :code, :description, cast(:menu_permissions as jsonb), 'active')"
            ),
            {
                "id": role_id,
                "tenant_id": tenant_id,
                "name": "系统管理员",
                "code": "admin",
                "description": "拥有系统最高操作权限",
                "menu_permissions": "[]",
            },
        )
        bind.execute(
            sa.text(
                "update roles set menu_permissions = cast(:permissions as jsonb) where id = :id"
            ),
            {"permissions": __import__("json").dumps(MENU_PERMISSIONS), "id": role_id},
        )
        bind.execute(
            sa.text(
                "insert into users (id, tenant_id, username, password, name, phone, email, department_id, role_ids, role, status) "
                "values (:id, :tenant_id, 'admin', 'admin', '系统管理员', null, 'admin@example.com', "
                ":department_id, cast(:role_ids as jsonb), 'admin', 'active')"
            ),
            {
                "id": admin_id,
                "tenant_id": tenant_id,
                "department_id": department_id,
                "role_ids": __import__("json").dumps([str(role_id)]),
            },
        )


def downgrade() -> None:
    op.drop_table("roles")
    op.drop_table("departments")
    op.drop_column("users", "role_ids")
    op.drop_column("users", "department_id")
    op.drop_column("users", "password")
    op.drop_column("users", "username")
