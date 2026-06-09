from __future__ import annotations

import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class ApiResponse(BaseModel):
    data: Any
    meta: dict[str, str] = Field(default_factory=lambda: {"request_id": "local-dev"})


class TenantContext(BaseModel):
    tenant_id: uuid.UUID


class ExhibitionEventCreate(BaseModel):
    name: str
    city: str | None = None
    venue: str | None = None
    start_date: date | None = None
    end_date: date | None = None
    qr_code_id: str | None = None
    default_region_id: uuid.UUID | None = None


class ScanLeadCreate(BaseModel):
    contact_name: str = Field(alias="name")
    contact_phone: str = Field(alias="phone")
    company_name: str
    company_address: str
    has_project: bool = False
    project_name: str | None = None
    project_address: str | None = None
    contractor_name: str | None = None
    official_tender_url: str | None = None
    budget_amount: Decimal | None = None


class ManualLeadCreate(ScanLeadCreate):
    pass


class LeadRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    contact_name: str
    contact_phone: str
    company_name: str
    company_address: str
    has_project: bool
    project_name: str | None
    project_address: str | None
    contractor_name: str | None
    budget_amount: Decimal | None
    ai_status: str
    manual_status: str
    quality_score: Decimal | None
    region_id: uuid.UUID | None
    owner_id: uuid.UUID | None
    assigned_at: datetime | None
    next_follow_up_at: datetime | None


class FollowUpCreate(BaseModel):
    channel: str = "phone"
    summary: str
    original_content: str | None = None
    next_action: str | None = None
    next_follow_up_at: datetime | None = None


class ProjectRegistrationCreate(BaseModel):
    project_name: str
    project_address: str
    contractor_name: str
    budget_amount: Decimal | None = None
    official_tender_url: str | None = None
    solution_scope: str | None = None


class ProjectRegistrationRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    lead_id: uuid.UUID | None
    project_name: str
    project_address: str
    contractor_name: str
    status: str
    budget_amount: Decimal | None
    duplicate_check_result: dict[str, Any]
    project_fingerprint: str
    conflict_registration_id: uuid.UUID | None
    created_at: datetime
    submitted_at: datetime | None
    reviewed_at: datetime | None


class ReviewRegistrationRequest(BaseModel):
    decision: str
    comment: str | None = None
    conflict_registration_id: uuid.UUID | None = None


class OpportunityStageChangeRequest(BaseModel):
    stage: str
