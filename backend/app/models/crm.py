from __future__ import annotations

import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Any

from sqlalchemy import Boolean, Date, DateTime, Numeric, Text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.models.mixins import TenantScopedMixin


class ExhibitionEvent(Base, TenantScopedMixin):
    __tablename__ = "exhibition_events"

    name: Mapped[str] = mapped_column(Text)
    city: Mapped[str | None] = mapped_column(Text)
    venue: Mapped[str | None] = mapped_column(Text)
    start_date: Mapped[date | None] = mapped_column(Date)
    end_date: Mapped[date | None] = mapped_column(Date)
    status: Mapped[str] = mapped_column(Text, default="scheduled")
    qr_code_id: Mapped[str | None] = mapped_column(Text)
    default_region_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))


class Lead(Base, TenantScopedMixin):
    __tablename__ = "leads"

    source: Mapped[str] = mapped_column(Text, default="exhibition_retained_file")
    exhibition_event_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    qr_scan_id: Mapped[str | None] = mapped_column(Text)
    region_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    owner_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    assigned_manager_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    assigned_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    assignment_reason: Mapped[str | None] = mapped_column(Text)
    contact_name: Mapped[str] = mapped_column(Text)
    contact_phone: Mapped[str] = mapped_column(Text)
    company_name: Mapped[str] = mapped_column(Text)
    company_address: Mapped[str] = mapped_column(Text)
    has_project: Mapped[bool] = mapped_column(Boolean, default=False)
    project_name: Mapped[str | None] = mapped_column(Text)
    project_address: Mapped[str | None] = mapped_column(Text)
    contractor_name: Mapped[str | None] = mapped_column(Text)
    official_tender_url: Mapped[str | None] = mapped_column(Text)
    official_tender_verified: Mapped[bool] = mapped_column(Boolean, default=False)
    budget_amount: Mapped[Decimal | None] = mapped_column(Numeric(14, 2))
    ai_status: Mapped[str] = mapped_column(Text, default="new")
    manual_status: Mapped[str] = mapped_column(Text, default="new")
    quality_score: Mapped[Decimal | None] = mapped_column(Numeric(5, 2))
    next_follow_up_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class FollowUp(Base, TenantScopedMixin):
    __tablename__ = "follow_ups"

    target_type: Mapped[str] = mapped_column(Text)
    target_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True))
    owner_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    channel: Mapped[str] = mapped_column(Text, default="phone")
    summary: Mapped[str] = mapped_column(Text)
    original_content: Mapped[str | None] = mapped_column(Text)
    ai_extracted_fields: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict)
    next_action: Mapped[str | None] = mapped_column(Text)
    next_follow_up_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class ProjectRegistration(Base, TenantScopedMixin):
    __tablename__ = "project_registrations"

    lead_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    opportunity_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    region_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    project_name: Mapped[str] = mapped_column(Text)
    project_address: Mapped[str] = mapped_column(Text)
    contractor_name: Mapped[str] = mapped_column(Text)
    project_contact_name: Mapped[str | None] = mapped_column(Text)
    project_contact_phone: Mapped[str | None] = mapped_column(Text)
    project_detail_address: Mapped[str | None] = mapped_column(Text)
    project_source: Mapped[str | None] = mapped_column(Text)
    business_type: Mapped[str | None] = mapped_column(Text)
    designer_name: Mapped[str | None] = mapped_column(Text)
    proprietor_name: Mapped[str | None] = mapped_column(Text)
    project_description: Mapped[str | None] = mapped_column(Text)
    owner_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    reviewer_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    status: Mapped[str] = mapped_column(Text, default="draft")
    budget_amount: Mapped[Decimal | None] = mapped_column(Numeric(14, 2))
    official_tender_url: Mapped[str | None] = mapped_column(Text)
    official_tender_verified: Mapped[bool] = mapped_column(Boolean, default=False)
    solution_scope: Mapped[str | None] = mapped_column(Text)
    duplicate_check_result: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict)
    conflict_registration_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    project_fingerprint: Mapped[str] = mapped_column(Text)
    reject_reason: Mapped[str | None] = mapped_column(Text)
    reject_reason_type: Mapped[str | None] = mapped_column(Text)
    submitted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class PotentialCustomer(Base, TenantScopedMixin):
    __tablename__ = "potential_customers"

    source_lead_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    source_registration_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    owner_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    region_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    name: Mapped[str] = mapped_column(Text)
    contact_name: Mapped[str | None] = mapped_column(Text)
    contact_phone: Mapped[str | None] = mapped_column(Text)
    project_name: Mapped[str | None] = mapped_column(Text)
    project_address: Mapped[str | None] = mapped_column(Text)
    reason: Mapped[str | None] = mapped_column(Text)
    next_follow_up_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    status: Mapped[str] = mapped_column(Text, default="nurturing")


class Opportunity(Base, TenantScopedMixin):
    __tablename__ = "opportunities"

    lead_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    registration_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    customer_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    owner_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    name: Mapped[str] = mapped_column(Text)
    stage: Mapped[str] = mapped_column(Text, default="solution_confirming")
    estimated_amount: Mapped[Decimal | None] = mapped_column(Numeric(14, 2))
    probability: Mapped[Decimal | None] = mapped_column(Numeric(5, 2))
    expected_close_date: Mapped[date | None] = mapped_column(Date)
    solution_summary: Mapped[str | None] = mapped_column(Text)
    solution_confirmed: Mapped[bool] = mapped_column(Boolean, default=False)
    quote_status: Mapped[str | None] = mapped_column(Text)
    contract_ready: Mapped[bool] = mapped_column(Boolean, default=False)
    lost_reason: Mapped[str | None] = mapped_column(Text)


class Customer(Base, TenantScopedMixin):
    __tablename__ = "customers"

    owner_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    owner_name: Mapped[str | None] = mapped_column(Text)
    name: Mapped[str] = mapped_column(Text)
    legal_representative: Mapped[str | None] = mapped_column(Text)
    short_name: Mapped[str | None] = mapped_column(Text)
    common_currency: Mapped[str | None] = mapped_column(Text)
    registered_capital: Mapped[Decimal | None] = mapped_column(Numeric(14, 2))
    registered_capital_currency: Mapped[str | None] = mapped_column(Text)
    contact_name: Mapped[str | None] = mapped_column(Text)
    contact_title: Mapped[str | None] = mapped_column(Text)
    contact_phone: Mapped[str | None] = mapped_column(Text)
    contact_email: Mapped[str | None] = mapped_column(Text)
    contact_region: Mapped[str | None] = mapped_column(Text)
    contact_detail_address: Mapped[str | None] = mapped_column(Text)
    registered_region: Mapped[str | None] = mapped_column(Text)
    registered_detail_address: Mapped[str | None] = mapped_column(Text)
    business_license_url: Mapped[str | None] = mapped_column(Text)
    customer_type: Mapped[str] = mapped_column(Text, default="project_customer")
    city: Mapped[str | None] = mapped_column(Text)
    company_address: Mapped[str | None] = mapped_column(Text)
    cooperation_status: Mapped[str] = mapped_column(Text, default="active")
    created_from_lead_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    created_from_registration_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    created_from_opportunity_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
