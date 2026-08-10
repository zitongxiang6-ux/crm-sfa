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


class LoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=100)
    password: str = Field(min_length=1, max_length=200)


class DepartmentCreate(BaseModel):
    name: str
    parent_id: uuid.UUID | None = None
    manager_name: str | None = None
    status: str = "active"


class RoleCreate(BaseModel):
    name: str
    code: str
    description: str | None = None
    menu_permissions: list[str] = Field(default_factory=list)
    status: str = "active"


class EmployeeCreate(BaseModel):
    username: str = Field(min_length=1, max_length=100)
    password: str = Field(min_length=6, max_length=200)
    name: str = Field(min_length=1, max_length=100)
    phone: str | None = None
    email: str | None = None
    department_id: uuid.UUID | None = None
    role_ids: list[str] = Field(min_length=1)
    status: str = "active"


class EmployeeUpdate(BaseModel):
    username: str = Field(min_length=1, max_length=100)
    password: str | None = Field(default=None, min_length=6, max_length=200)
    name: str = Field(min_length=1, max_length=100)
    phone: str | None = None
    email: str | None = None
    department_id: uuid.UUID | None = None
    role_ids: list[str] = Field(min_length=1)
    status: str = "active"


class ExhibitionEventCreate(BaseModel):
    name: str
    city: str | None = None
    venue: str | None = None
    start_date: date | None = None
    end_date: date | None = None
    status: str = "scheduled"
    qr_code_id: str | None = None
    default_region_id: uuid.UUID | None = None


class ExhibitionEventUpdate(BaseModel):
    name: str | None = None
    city: str | None = None
    venue: str | None = None
    start_date: date | None = None
    end_date: date | None = None
    status: str | None = None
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
    source: str


class LeadUpdate(BaseModel):
    contact_name: str | None = None
    contact_phone: str | None = None
    company_name: str | None = None
    company_address: str | None = None
    has_project: bool | None = None
    project_name: str | None = None
    project_address: str | None = None
    contractor_name: str | None = None
    budget_amount: Decimal | None = None
    source: str | None = None


class LeadRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    source: str
    exhibition_event_id: uuid.UUID | None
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
    project_contact_name: str | None = None
    project_contact_phone: str | None = None
    project_detail_address: str | None = None
    project_source: str | None = None
    business_type: str | None = None
    designer_name: str | None = None
    proprietor_name: str | None = None
    project_description: str | None = None


class ProjectRegistrationRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    lead_id: uuid.UUID | None
    project_name: str
    project_address: str
    contractor_name: str
    project_contact_name: str | None
    project_contact_phone: str | None
    project_detail_address: str | None
    project_source: str | None
    business_type: str | None
    designer_name: str | None
    proprietor_name: str | None
    project_description: str | None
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


class AiQueryRequest(BaseModel):
    query: str


class CustomerConvertRequest(BaseModel):
    name: str
    legal_representative: str
    short_name: str | None = None
    common_currency: str
    registered_capital: Decimal
    registered_capital_currency: str
    contact_name: str
    contact_title: str
    contact_phone: str
    contact_email: str | None = None
    contact_region: str
    contact_detail_address: str
    registered_region: str
    registered_detail_address: str
    business_license_url: str | None = None
    owner_name: str


class CustomerUpdate(BaseModel):
    name: str | None = None
    legal_representative: str | None = None
    short_name: str | None = None
    common_currency: str | None = None
    registered_capital: Decimal | None = None
    registered_capital_currency: str | None = None
    contact_name: str | None = None
    contact_title: str | None = None
    contact_phone: str | None = None
    contact_email: str | None = None
    contact_region: str | None = None
    contact_detail_address: str | None = None
    registered_region: str | None = None
    registered_detail_address: str | None = None
    business_license_url: str | None = None
    owner_name: str | None = None
    cooperation_status: str | None = None
