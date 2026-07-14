"""initial schema

Revision ID: 20260605_0001
Revises:
Create Date: 2026-06-05
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "20260605_0001"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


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
    op.create_table(
        "tenants",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("plan", sa.Text(), nullable=False, server_default="mvp"),
        sa.Column("status", sa.Text(), nullable=False, server_default="active"),
        sa.Column(
            "ai_policy", postgresql.JSONB(), nullable=False, server_default=sa.text("'{}'::jsonb")
        ),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
    )

    op.create_table(
        "users",
        *base_columns(),
        sa.Column("username", sa.Text(), nullable=True),
        sa.Column("password", sa.Text(), nullable=True),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("phone", sa.Text(), nullable=True),
        sa.Column("email", sa.Text(), nullable=True),
        sa.Column("department_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column(
            "role_ids", postgresql.JSONB(), nullable=False, server_default=sa.text("'[]'::jsonb")
        ),
        sa.Column("role", sa.Text(), nullable=False, server_default="sales_manager"),
        sa.Column("status", sa.Text(), nullable=False, server_default="active"),
    )

    op.create_table(
        "departments",
        *base_columns(),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("parent_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("manager_name", sa.Text(), nullable=True),
        sa.Column("status", sa.Text(), nullable=False, server_default="active"),
    )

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

    op.create_table(
        "sales_regions",
        *base_columns(),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column(
            "matching_rule",
            postgresql.JSONB(),
            nullable=False,
            server_default=sa.text("'{}'::jsonb"),
        ),
        sa.Column("assignment_strategy", sa.Text(), nullable=False, server_default="round_robin"),
        sa.Column("status", sa.Text(), nullable=False, server_default="active"),
    )

    op.create_table(
        "sales_region_managers",
        *base_columns(),
        sa.Column("region_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("order_index", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("active", sa.Boolean(), nullable=False, server_default=sa.true()),
    )

    op.create_table(
        "exhibition_events",
        *base_columns(),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("city", sa.Text(), nullable=True),
        sa.Column("venue", sa.Text(), nullable=True),
        sa.Column("start_date", sa.Date(), nullable=True),
        sa.Column("end_date", sa.Date(), nullable=True),
        sa.Column("status", sa.Text(), nullable=False, server_default="scheduled"),
        sa.Column("qr_code_id", sa.Text(), nullable=True),
        sa.Column("default_region_id", postgresql.UUID(as_uuid=True), nullable=True),
    )

    op.create_table(
        "leads",
        *base_columns(),
        sa.Column("source", sa.Text(), nullable=False, server_default="exhibition_qr"),
        sa.Column("exhibition_event_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("qr_scan_id", sa.Text(), nullable=True),
        sa.Column("region_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("owner_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("assigned_manager_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("assigned_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("assignment_reason", sa.Text(), nullable=True),
        sa.Column("contact_name", sa.Text(), nullable=False),
        sa.Column("contact_phone", sa.Text(), nullable=False),
        sa.Column("company_name", sa.Text(), nullable=False),
        sa.Column("company_address", sa.Text(), nullable=False),
        sa.Column("has_project", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("project_name", sa.Text(), nullable=True),
        sa.Column("project_address", sa.Text(), nullable=True),
        sa.Column("contractor_name", sa.Text(), nullable=True),
        sa.Column("official_tender_url", sa.Text(), nullable=True),
        sa.Column(
            "official_tender_verified", sa.Boolean(), nullable=False, server_default=sa.false()
        ),
        sa.Column("budget_amount", sa.Numeric(14, 2), nullable=True),
        sa.Column("ai_status", sa.Text(), nullable=False, server_default="new"),
        sa.Column("manual_status", sa.Text(), nullable=False, server_default="new"),
        sa.Column("quality_score", sa.Numeric(5, 2), nullable=True),
        sa.Column("next_follow_up_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index(
        "ix_leads_tenant_owner_status", "leads", ["tenant_id", "owner_id", "manual_status"]
    )
    op.create_index("ix_leads_tenant_region", "leads", ["tenant_id", "region_id"])
    op.create_index("ix_leads_tenant_phone", "leads", ["tenant_id", "contact_phone"])

    op.create_table(
        "follow_ups",
        *base_columns(),
        sa.Column("target_type", sa.Text(), nullable=False),
        sa.Column("target_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("owner_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("channel", sa.Text(), nullable=False, server_default="phone"),
        sa.Column("summary", sa.Text(), nullable=False),
        sa.Column("original_content", sa.Text(), nullable=True),
        sa.Column(
            "ai_extracted_fields",
            postgresql.JSONB(),
            nullable=False,
            server_default=sa.text("'{}'::jsonb"),
        ),
        sa.Column("next_action", sa.Text(), nullable=True),
        sa.Column("next_follow_up_at", sa.DateTime(timezone=True), nullable=True),
    )

    op.create_table(
        "project_registrations",
        *base_columns(),
        sa.Column("lead_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("opportunity_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("region_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("project_name", sa.Text(), nullable=False),
        sa.Column("project_address", sa.Text(), nullable=False),
        sa.Column("contractor_name", sa.Text(), nullable=False),
        sa.Column("project_contact_name", sa.Text(), nullable=True),
        sa.Column("project_contact_phone", sa.Text(), nullable=True),
        sa.Column("project_detail_address", sa.Text(), nullable=True),
        sa.Column("project_source", sa.Text(), nullable=True),
        sa.Column("business_type", sa.Text(), nullable=True),
        sa.Column("designer_name", sa.Text(), nullable=True),
        sa.Column("proprietor_name", sa.Text(), nullable=True),
        sa.Column("project_description", sa.Text(), nullable=True),
        sa.Column("owner_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("reviewer_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("status", sa.Text(), nullable=False, server_default="draft"),
        sa.Column("budget_amount", sa.Numeric(14, 2), nullable=True),
        sa.Column("official_tender_url", sa.Text(), nullable=True),
        sa.Column(
            "official_tender_verified", sa.Boolean(), nullable=False, server_default=sa.false()
        ),
        sa.Column("solution_scope", sa.Text(), nullable=True),
        sa.Column(
            "duplicate_check_result",
            postgresql.JSONB(),
            nullable=False,
            server_default=sa.text("'{}'::jsonb"),
        ),
        sa.Column("conflict_registration_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("project_fingerprint", sa.Text(), nullable=False),
        sa.Column("reject_reason", sa.Text(), nullable=True),
        sa.Column("reject_reason_type", sa.Text(), nullable=True),
        sa.Column("submitted_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index(
        "ix_project_registrations_fingerprint",
        "project_registrations",
        ["tenant_id", "project_fingerprint"],
    )

    op.create_table(
        "potential_customers",
        *base_columns(),
        sa.Column("source_lead_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("source_registration_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("owner_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("region_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("contact_name", sa.Text(), nullable=True),
        sa.Column("contact_phone", sa.Text(), nullable=True),
        sa.Column("project_name", sa.Text(), nullable=True),
        sa.Column("project_address", sa.Text(), nullable=True),
        sa.Column("reason", sa.Text(), nullable=True),
        sa.Column("next_follow_up_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("status", sa.Text(), nullable=False, server_default="nurturing"),
    )

    op.create_table(
        "opportunities",
        *base_columns(),
        sa.Column("lead_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("registration_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("customer_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("owner_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("stage", sa.Text(), nullable=False, server_default="solution_confirming"),
        sa.Column("estimated_amount", sa.Numeric(14, 2), nullable=True),
        sa.Column("probability", sa.Numeric(5, 2), nullable=True),
        sa.Column("expected_close_date", sa.Date(), nullable=True),
        sa.Column("solution_summary", sa.Text(), nullable=True),
        sa.Column("solution_confirmed", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("quote_status", sa.Text(), nullable=True),
        sa.Column("contract_ready", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("lost_reason", sa.Text(), nullable=True),
    )

    op.create_table(
        "customers",
        *base_columns(),
        sa.Column("owner_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("owner_name", sa.Text(), nullable=True),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("legal_representative", sa.Text(), nullable=True),
        sa.Column("short_name", sa.Text(), nullable=True),
        sa.Column("common_currency", sa.Text(), nullable=True),
        sa.Column("registered_capital", sa.Numeric(14, 2), nullable=True),
        sa.Column("registered_capital_currency", sa.Text(), nullable=True),
        sa.Column("contact_name", sa.Text(), nullable=True),
        sa.Column("contact_title", sa.Text(), nullable=True),
        sa.Column("contact_phone", sa.Text(), nullable=True),
        sa.Column("contact_email", sa.Text(), nullable=True),
        sa.Column("contact_region", sa.Text(), nullable=True),
        sa.Column("contact_detail_address", sa.Text(), nullable=True),
        sa.Column("registered_region", sa.Text(), nullable=True),
        sa.Column("registered_detail_address", sa.Text(), nullable=True),
        sa.Column("business_license_url", sa.Text(), nullable=True),
        sa.Column("customer_type", sa.Text(), nullable=False, server_default="project_customer"),
        sa.Column("city", sa.Text(), nullable=True),
        sa.Column("company_address", sa.Text(), nullable=True),
        sa.Column("cooperation_status", sa.Text(), nullable=False, server_default="active"),
        sa.Column("created_from_lead_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("created_from_registration_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("created_from_opportunity_id", postgresql.UUID(as_uuid=True), nullable=True),
    )

    op.create_table(
        "audit_logs",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("tenant_id", postgresql.UUID(as_uuid=True), nullable=False, index=True),
        sa.Column("actor_type", sa.Text(), nullable=False, server_default="system"),
        sa.Column("actor_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("action", sa.Text(), nullable=False),
        sa.Column("target_type", sa.Text(), nullable=False),
        sa.Column("target_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column(
            "before_data", postgresql.JSONB(), nullable=False, server_default=sa.text("'{}'::jsonb")
        ),
        sa.Column(
            "after_data", postgresql.JSONB(), nullable=False, server_default=sa.text("'{}'::jsonb")
        ),
        sa.Column("reason", sa.Text(), nullable=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
    )


def downgrade() -> None:
    for table in [
        "audit_logs",
        "customers",
        "opportunities",
        "potential_customers",
        "project_registrations",
        "follow_ups",
        "leads",
        "exhibition_events",
        "sales_region_managers",
        "sales_regions",
        "users",
        "tenants",
    ]:
        op.drop_table(table)
