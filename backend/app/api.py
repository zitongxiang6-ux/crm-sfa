from __future__ import annotations

from datetime import datetime, timezone
from decimal import Decimal
from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.db.session import get_db
from app.models import (
    Customer,
    ExhibitionEvent,
    FollowUp,
    Lead,
    Opportunity,
    PotentialCustomer,
    ProjectRegistration,
)
from app.schemas import (
    ApiResponse,
    ExhibitionEventCreate,
    FollowUpCreate,
    LeadRead,
    ManualLeadCreate,
    OpportunityStageChangeRequest,
    ProjectRegistrationCreate,
    ProjectRegistrationRead,
    ReviewRegistrationRequest,
    ScanLeadCreate,
)
from app.services import (
    ai_status_for_lead,
    approve_registration,
    assign_manager,
    audit_log,
    check_registration_duplicates,
    get_or_create_demo_tenant,
    match_region,
    project_fingerprint,
    quality_for_lead,
    reject_registration_to_potential_customer,
    resolve_tenant_id,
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
    event = ExhibitionEvent(tenant_id=tenant_id, **payload.model_dump())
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


@router.get("/exhibition-events/{event_id}/qr", response_model=ApiResponse)
def get_exhibition_event_qr(event_id: UUID, db: Session = Depends(get_db)) -> ApiResponse:
    tenant_id = resolve_tenant_id(db)
    event = db.get(ExhibitionEvent, event_id)
    if not event or event.tenant_id != tenant_id:
        raise HTTPException(status_code=404, detail="exhibition event not found")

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
    event = db.get(ExhibitionEvent, event_id)
    if not event or event.tenant_id != tenant_id:
        raise HTTPException(status_code=404, detail="exhibition event not found")
    return ApiResponse(data=model_dict(event))


@router.post("/public/exhibition-events/{event_id}/scan-leads", response_model=ApiResponse)
def create_scan_lead(
    event_id: UUID,
    payload: ScanLeadCreate,
    db: Session = Depends(get_db),
) -> ApiResponse:
    tenant_id = resolve_tenant_id(db)
    event = db.get(ExhibitionEvent, event_id)
    if not event or event.tenant_id != tenant_id:
        raise HTTPException(status_code=404, detail="exhibition event not found")

    lead = create_lead_record(db, tenant_id=tenant_id, payload=payload, source="exhibition_qr", event=event)
    db.flush()
    audit_log(
        db,
        tenant_id=tenant_id,
        action="create_lead_from_exhibition_scan",
        target_type="lead",
        target_id=lead.id,
        after_data={"owner_id": str(lead.owner_id) if lead.owner_id else None, "ai_status": lead.ai_status},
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
    lead = create_lead_record(db, tenant_id=tenant_id, payload=payload, source="manual")
    db.flush()
    audit_log(
        db,
        tenant_id=tenant_id,
        action="create_manual_lead",
        target_type="lead",
        target_id=lead.id,
        after_data={"owner_id": str(lead.owner_id) if lead.owner_id else None, "ai_status": lead.ai_status},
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
def submit_project_registration(registration_id: UUID, db: Session = Depends(get_db)) -> ApiResponse:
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


@router.post("/project-registrations/{registration_id}/check-duplicates", response_model=ApiResponse)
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
    elif payload.decision == "needs_more_info":
        registration.status = "needs_more_info"
        registration.reviewed_at = datetime.now(timezone.utc)
        result = registration
        action = "request_project_registration_more_info"
    elif payload.decision == "rejected":
        result = reject_registration_to_potential_customer(db, tenant_id, registration, payload.comment)
        action = "reject_project_registration"
    else:
        raise HTTPException(status_code=400, detail="decision must be approved, rejected or needs_more_info")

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
    opportunity.quote_status = "quoted" if payload.stage in {"quoted", "negotiating", "contract_ready"} else None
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
def convert_opportunity_to_customer(opportunity_id: UUID, db: Session = Depends(get_db)) -> ApiResponse:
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
        raise HTTPException(status_code=400, detail="opportunity must be contract_ready before conversion")

    lead = db.get(Lead, opportunity.lead_id) if opportunity.lead_id else None
    registration = (
        db.get(ProjectRegistration, opportunity.registration_id)
        if opportunity.registration_id
        else None
    )
    customer = Customer(
        tenant_id=tenant_id,
        owner_id=opportunity.owner_id,
        name=lead.company_name if lead else opportunity.name,
        company_address=lead.company_address if lead else None,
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


@router.get("/dashboards/mvp-summary", response_model=ApiResponse)
def dashboard_summary(db: Session = Depends(get_db)) -> ApiResponse:
    tenant_id = resolve_tenant_id(db)

    def count(model: Any, *where: Any) -> int:
        return int(
            db.scalar(select(func.count()).select_from(model).where(model.tenant_id == tenant_id, *where))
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
        "registration_pass_rate": round(approved / total_registrations, 2) if total_registrations else 0,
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
