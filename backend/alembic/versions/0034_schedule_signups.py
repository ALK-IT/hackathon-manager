"""add schedule signups

Revision ID: 0034
Revises: 0033
"""

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "0034"
down_revision: str | None = "0033"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "schedule_items",
        sa.Column("capacity", sa.Integer(), nullable=True),
    )
    op.add_column(
        "schedule_items",
        sa.Column(
            "registration_opens",
            sa.Boolean(),
            server_default=sa.text("true"),
            nullable=False,
        ),
    )
    op.create_table(
        "schedule_signups",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("public_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("item_id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["item_id"],
            ["schedule_items.id"],
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["users.id"],
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("item_id", "user_id", name="uq_schedule_signup_item_user"),
    )
    op.create_index(
        "ix_schedule_signups_public_id",
        "schedule_signups",
        ["public_id"],
        unique=True,
    )
    op.create_index("ix_schedule_signups_item_id", "schedule_signups", ["item_id"])
    op.create_index("ix_schedule_signups_user_id", "schedule_signups", ["user_id"])


def downgrade() -> None:
    op.drop_index("ix_schedule_signups_user_id", table_name="schedule_signups")
    op.drop_index("ix_schedule_signups_item_id", table_name="schedule_signups")
    op.drop_index("ix_schedule_signups_public_id", table_name="schedule_signups")
    op.drop_table("schedule_signups")
    op.drop_column("schedule_items", "registration_opens")
    op.drop_column("schedule_items", "capacity")
