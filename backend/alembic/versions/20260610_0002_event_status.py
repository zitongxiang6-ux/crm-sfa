"""add exhibition event status

Revision ID: 20260610_0002
Revises: 20260605_0001
Create Date: 2026-06-10
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "20260610_0002"
down_revision: Union[str, None] = "20260605_0001"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    columns = {column["name"] for column in sa.inspect(op.get_bind()).get_columns("exhibition_events")}
    if "status" not in columns:
        op.add_column(
            "exhibition_events",
            sa.Column("status", sa.Text(), nullable=False, server_default="scheduled"),
        )


def downgrade() -> None:
    op.drop_column("exhibition_events", "status")
