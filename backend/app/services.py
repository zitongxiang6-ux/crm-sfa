from __future__ import annotations

import re
import uuid
from datetime import datetime, timezone
from decimal import Decimal
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.auth import hash_password, password_needs_upgrade
from app.core.config import settings
from app.models import (
    AuditLog,
    Department,
    ExhibitionEvent,
    Lead,
    Opportunity,
    PotentialCustomer,
    ProjectRegistration,
    Role,
    SalesRegion,
    SalesRegionManager,
    Tenant,
    User,
)


SYSTEM_MENU_PERMISSIONS = [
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


def ensure_system_identity(db: Session, tenant: Tenant) -> None:
    department = db.scalar(
        select(Department).where(Department.tenant_id == tenant.id, Department.name == "系统管理部")
    )
    if not department:
        department = Department(
            tenant_id=tenant.id,
            name="系统管理部",
            manager_name="admin",
        )
        db.add(department)
        db.flush()

    role = db.scalar(select(Role).where(Role.tenant_id == tenant.id, Role.code == "admin"))
    if not role:
        role = Role(
            tenant_id=tenant.id,
            name="系统管理员",
            code="admin",
            description="拥有系统最高操作权限",
            menu_permissions=SYSTEM_MENU_PERMISSIONS,
        )
        db.add(role)
        db.flush()
    else:
        role.menu_permissions = SYSTEM_MENU_PERMISSIONS
        role.status = "active"

    admin = db.scalar(select(User).where(User.tenant_id == tenant.id, User.username == "admin"))
    if not admin:
        admin = User(
            tenant_id=tenant.id,
            username="admin",
            password=hash_password("admin"),
            name="系统管理员",
            email="admin@example.com",
            department_id=department.id,
            role_ids=[str(role.id)],
            role="admin",
            status="active",
        )
        db.add(admin)
    else:
        if password_needs_upgrade(admin.password):
            admin.password = hash_password("admin")
        admin.name = admin.name or "系统管理员"
        admin.department_id = department.id
        admin.role_ids = [str(role.id)]
        admin.role = "admin"
        admin.status = "active"


def normalize(value: str | None) -> str:
    if not value:
        return ""
    text = value.strip().lower()
    text = re.sub(r"\s+", "", text)
    text = re.sub(r"[^\w\u4e00-\u9fff]", "", text)
    return text


def project_fingerprint(project_name: str, project_address: str, contractor_name: str) -> str:
    return "|".join(
        [
            normalize(project_name),
            normalize(project_address),
            normalize(contractor_name),
        ]
    )


def quality_for_lead(
    has_project: bool,
    project_address: str | None,
    budget_amount: Decimal | None,
) -> Decimal:
    score = Decimal("35")
    if has_project:
        score += Decimal("30")
    if project_address:
        score += Decimal("20")
    if budget_amount:
        score += Decimal("15")
    return min(score, Decimal("100"))


def ai_status_for_lead(
    has_project: bool,
    project_address: str | None,
    budget_amount: Decimal | None,
) -> str:
    if has_project and project_address and budget_amount:
        return "project_identified"
    if has_project:
        return "needs_project_details"
    return "new"


def get_or_create_demo_tenant(db: Session) -> Tenant:
    tenant = db.scalar(select(Tenant).where(Tenant.name == settings.demo_tenant_name))
    if tenant:
        ensure_system_identity(db, tenant)
        return tenant

    tenant = Tenant(name=settings.demo_tenant_name)
    db.add(tenant)
    db.flush()
    ensure_system_identity(db, tenant)

    sales_manager = User(
        tenant_id=tenant.id,
        name="East China Sales Manager",
        phone="13800000001",
        email="sales-east@example.com",
        role="sales_manager",
    )
    reviewer = User(
        tenant_id=tenant.id,
        name="Sales Admin Reviewer",
        phone="13800000002",
        email="review@example.com",
        role="sales_admin",
    )
    region = SalesRegion(
        tenant_id=tenant.id,
        name="East China Region",
        matching_rule={
            "keywords": [
                "\u4e0a\u6d77",
                "\u6c5f\u82cf",
                "\u6d59\u6c5f",
                "\u676d\u5dde",
                "\u5357\u4eac",
                "\u82cf\u5dde",
            ]
        },
    )
    db.add_all([sales_manager, reviewer, region])
    db.flush()

    db.add(
        SalesRegionManager(
            tenant_id=tenant.id,
            region_id=region.id,
            user_id=sales_manager.id,
            order_index=1,
        )
    )
    db.add(
        ExhibitionEvent(
            tenant_id=tenant.id,
            name="Smart Home Expo Demo",
            city="\u676d\u5dde",
            venue="Hangzhou International Expo Center",
            qr_code_id="demo-hangzhou-2026",
            default_region_id=region.id,
        )
    )
    db.commit()
    return tenant


def resolve_tenant_id(db: Session) -> uuid.UUID:
    return get_or_create_demo_tenant(db).id


def match_region(db: Session, tenant_id: uuid.UUID, company_address: str) -> SalesRegion | None:
    regions = db.scalars(
        select(SalesRegion).where(
            SalesRegion.tenant_id == tenant_id, SalesRegion.status == "active"
        )
    ).all()
    for region in regions:
        keywords = region.matching_rule.get("keywords", []) if region.matching_rule else []
        if any(keyword and keyword in company_address for keyword in keywords):
            return region
    return regions[0] if regions else None


def assign_manager(
    db: Session, tenant_id: uuid.UUID, region_id: uuid.UUID | None
) -> uuid.UUID | None:
    if not region_id:
        return None
    managers = db.scalars(
        select(SalesRegionManager)
        .where(
            SalesRegionManager.tenant_id == tenant_id,
            SalesRegionManager.region_id == region_id,
            SalesRegionManager.active.is_(True),
        )
        .order_by(SalesRegionManager.order_index.asc())
    ).all()
    if not managers:
        return None

    lead_count = (
        db.scalar(select(func.count()).select_from(Lead).where(Lead.region_id == region_id)) or 0
    )
    return managers[lead_count % len(managers)].user_id


def audit_log(
    db: Session,
    *,
    tenant_id: uuid.UUID,
    action: str,
    target_type: str,
    target_id: uuid.UUID | None,
    after_data: dict[str, Any] | None = None,
    reason: str | None = None,
) -> None:
    db.add(
        AuditLog(
            tenant_id=tenant_id,
            action=action,
            target_type=target_type,
            target_id=target_id,
            after_data=after_data or {},
            reason=reason,
        )
    )


def check_registration_duplicates(
    db: Session,
    tenant_id: uuid.UUID,
    registration: ProjectRegistration,
) -> dict[str, Any]:
    duplicates = db.scalars(
        select(ProjectRegistration).where(
            ProjectRegistration.tenant_id == tenant_id,
            ProjectRegistration.id != registration.id,
            ProjectRegistration.project_fingerprint == registration.project_fingerprint,
            ProjectRegistration.status.in_(["submitted", "needs_more_info", "approved"]),
        )
    ).all()
    result = {
        "possible_duplicates": [
            {
                "registration_id": str(item.id),
                "similarity": 1.0,
                "matched_fields": ["project_name", "project_address", "contractor_name"],
                "status": item.status,
            }
            for item in duplicates
        ],
        "recommendation": (
            "Possible duplicate registration. Sales admin review is required."
            if duplicates
            else "No confirmed duplicate registration found."
        ),
    }
    registration.duplicate_check_result = result
    if duplicates:
        registration.conflict_registration_id = duplicates[0].id
    return result


def approve_registration(
    db: Session, tenant_id: uuid.UUID, registration: ProjectRegistration
) -> Opportunity:
    lead = db.get(Lead, registration.lead_id) if registration.lead_id else None
    opportunity = Opportunity(
        tenant_id=tenant_id,
        lead_id=registration.lead_id,
        registration_id=registration.id,
        owner_id=registration.owner_id,
        name=registration.project_name,
        estimated_amount=registration.budget_amount,
        stage="registration_approved",
        probability=Decimal("0.20"),
    )
    registration.status = "approved"
    registration.reviewed_at = datetime.now(timezone.utc)
    if lead:
        lead.manual_status = "converted_to_opportunity"
    db.add(opportunity)
    db.flush()
    registration.opportunity_id = opportunity.id
    return opportunity


def reject_registration_to_potential_customer(
    db: Session,
    tenant_id: uuid.UUID,
    registration: ProjectRegistration,
    comment: str | None,
) -> PotentialCustomer:
    lead = db.get(Lead, registration.lead_id) if registration.lead_id else None
    registration.status = "rejected"
    registration.reject_reason = comment
    registration.reject_reason_type = "duplicate_project"
    registration.reviewed_at = datetime.now(timezone.utc)
    potential = PotentialCustomer(
        tenant_id=tenant_id,
        source_lead_id=registration.lead_id,
        source_registration_id=registration.id,
        owner_id=registration.owner_id,
        region_id=registration.region_id,
        name=lead.company_name if lead else registration.project_name,
        contact_name=lead.contact_name if lead else None,
        contact_phone=lead.contact_phone if lead else None,
        project_name=registration.project_name,
        project_address=registration.project_address,
        reason=comment
        or "Project registration was rejected; keep nurturing as potential customer.",
    )
    if lead:
        lead.manual_status = "potential_customer"
    db.add(potential)
    return potential
