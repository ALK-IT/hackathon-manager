"""add schedule signup waitlist

Revision ID: 0037
Revises: 0036
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "0037"
down_revision: str | None = "0036"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    sa_enum = sa.Enum("signed_up", "waitlisted", name="schedule_signup_status")
    sa_enum.create(op.get_bind(), checkfirst=True)
    op.add_column(
        "schedule_signups",
        sa.Column(
            "status",
            sa_enum,
            server_default="signed_up",
            nullable=False,
        ),
    )
    op.add_column("schedule_signups", sa.Column("position", sa.Integer(), nullable=True))
    op.create_index(
        "ix_schedule_signups_item_status_position",
        "schedule_signups",
        ["item_id", "status", "position"],
    )


def downgrade() -> None:
    op.drop_index(
        "ix_schedule_signups_item_status_position",
        table_name="schedule_signups",
    )
    op.drop_column("schedule_signups", "position")
    op.drop_column("schedule_signups", "status")
    sa.Enum(name="schedule_signup_status").drop(op.get_bind(), checkfirst=True)
