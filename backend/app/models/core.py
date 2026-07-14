from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import Boolean, DateTime, Integer, Text, func
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.models.mixins import IdMixin, TenantScopedMixin


class Tenant(Base, IdMixin):
    __tablename__ = "tenants"

    name: Mapped[str] = mapped_column(Text)
    plan: Mapped[str] = mapped_column(Text, default="mvp")
    status: Mapped[str] = mapped_column(Text, default="active")
    ai_policy: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class User(Base, TenantScopedMixin):
    __tablename__ = "users"

    username: Mapped[str | None] = mapped_column(Text)
    password: Mapped[str | None] = mapped_column(Text)
    name: Mapped[str] = mapped_column(Text)
    phone: Mapped[str | None] = mapped_column(Text)
    email: Mapped[str | None] = mapped_column(Text)
    department_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    role_ids: Mapped[list[str]] = mapped_column(JSONB, default=list)
    role: Mapped[str] = mapped_column(Text, default="sales_manager")
    status: Mapped[str] = mapped_column(Text, default="active")


class Role(Base, TenantScopedMixin):
    __tablename__ = "roles"

    name: Mapped[str] = mapped_column(Text)
    code: Mapped[str] = mapped_column(Text)
    description: Mapped[str | None] = mapped_column(Text)
    menu_permissions: Mapped[list[str]] = mapped_column(JSONB, default=list)
    status: Mapped[str] = mapped_column(Text, default="active")


class Department(Base, TenantScopedMixin):
    __tablename__ = "departments"

    name: Mapped[str] = mapped_column(Text)
    parent_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    manager_name: Mapped[str | None] = mapped_column(Text)
    status: Mapped[str] = mapped_column(Text, default="active")


class SalesRegion(Base, TenantScopedMixin):
    __tablename__ = "sales_regions"

    name: Mapped[str] = mapped_column(Text)
    matching_rule: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict)
    assignment_strategy: Mapped[str] = mapped_column(Text, default="round_robin")
    status: Mapped[str] = mapped_column(Text, default="active")


class SalesRegionManager(Base, TenantScopedMixin):
    __tablename__ = "sales_region_managers"

    region_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True))
    user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True))
    order_index: Mapped[int] = mapped_column(Integer, default=0)
    active: Mapped[bool] = mapped_column(Boolean, default=True)
