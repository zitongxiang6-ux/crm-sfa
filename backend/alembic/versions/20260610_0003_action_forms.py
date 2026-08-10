from __future__ import annotations

from alembic import op
import sqlalchemy as sa


revision = "20260610_0003"
down_revision = "20260610_0002"
branch_labels = None
depends_on = None


def upgrade() -> None:
    inspector = sa.inspect(op.get_bind())
    registration_columns = {
        column["name"] for column in inspector.get_columns("project_registrations")
    }
    for column_name in [
        "project_contact_name",
        "project_contact_phone",
        "project_detail_address",
        "project_source",
        "business_type",
        "designer_name",
        "proprietor_name",
        "project_description",
    ]:
        if column_name not in registration_columns:
            op.add_column("project_registrations", sa.Column(column_name, sa.Text(), nullable=True))

    customer_columns = {column["name"] for column in inspector.get_columns("customers")}
    for column in [
        sa.Column("owner_name", sa.Text(), nullable=True),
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
    ]:
        if column.name not in customer_columns:
            op.add_column("customers", column)


def downgrade() -> None:
    for column_name in [
        "business_license_url",
        "registered_detail_address",
        "registered_region",
        "contact_detail_address",
        "contact_region",
        "contact_email",
        "contact_phone",
        "contact_title",
        "contact_name",
        "registered_capital_currency",
        "registered_capital",
        "common_currency",
        "short_name",
        "legal_representative",
        "owner_name",
    ]:
        op.drop_column("customers", column_name)

    for column_name in [
        "project_description",
        "proprietor_name",
        "designer_name",
        "business_type",
        "project_source",
        "project_detail_address",
        "project_contact_phone",
        "project_contact_name",
    ]:
        op.drop_column("project_registrations", column_name)
