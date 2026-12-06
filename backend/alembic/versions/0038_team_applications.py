"""add team recruiting and applications

Revision ID: 0038
Revises: 0037
"""

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "0038"
down_revision: str | None = "0037"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "teams",
        sa.Column(
            "recruiting",
            sa.Boolean(),
            server_default=sa.text("false"),
            nullable=False,
        ),
    )
    status_enum = sa.Enum(
        "pending",
        "accepted",
        "declined",
        name="team_application_status",
    )
    status_enum.create(op.get_bind(), checkfirst=True)
    op.create_table(
        "team_applications",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("public_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("team_id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("status", status_enum, server_default="pending", nullable=False),
        sa.Column("message", sa.String(length=500), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["team_id"], ["teams.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("team_id", "user_id", name="uq_team_application_team_user"),
    )
    op.create_index(
        "ix_team_applications_public_id",
        "team_applications",
        ["public_id"],
        unique=True,
    )
    op.create_index("ix_team_applications_team_id", "team_applications", ["team_id"])
    op.create_index("ix_team_applications_user_id", "team_applications", ["user_id"])
    op.create_index("ix_team_applications_status", "team_applications", ["status"])


def downgrade() -> None:
    op.drop_index("ix_team_applications_status", table_name="team_applications")
    op.drop_index("ix_team_applications_user_id", table_name="team_applications")
    op.drop_index("ix_team_applications_team_id", table_name="team_applications")
    op.drop_index("ix_team_applications_public_id", table_name="team_applications")
    op.drop_table("team_applications")
    sa.Enum(name="team_application_status").drop(op.get_bind(), checkfirst=True)
    op.drop_column("teams", "recruiting")
