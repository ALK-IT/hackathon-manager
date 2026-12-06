"""create hackathon jurors and assignments

Revision ID: 0032
Revises: 0031
"""

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "0032"
down_revision: str | None = "0031"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "hackathon_jurors",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("public_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("hackathon_id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["hackathon_id"],
            ["hackathons.id"],
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["users.id"],
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("hackathon_id", "user_id", name="uq_hackathon_juror"),
    )
    op.create_index(
        "ix_hackathon_jurors_public_id",
        "hackathon_jurors",
        ["public_id"],
        unique=True,
    )
    op.create_index("ix_hackathon_jurors_hackathon_id", "hackathon_jurors", ["hackathon_id"])
    op.create_index("ix_hackathon_jurors_user_id", "hackathon_jurors", ["user_id"])

    op.create_table(
        "juror_assignments",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("public_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("juror_id", sa.Integer(), nullable=False),
        sa.Column("category_id", sa.Integer(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["juror_id"],
            ["hackathon_jurors.id"],
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["category_id"],
            ["competition_categories.id"],
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("juror_id", "category_id", name="uq_juror_assignment"),
    )
    op.create_index(
        "ix_juror_assignments_public_id",
        "juror_assignments",
        ["public_id"],
        unique=True,
    )
    op.create_index("ix_juror_assignments_juror_id", "juror_assignments", ["juror_id"])
    op.create_index("ix_juror_assignments_category_id", "juror_assignments", ["category_id"])


def downgrade() -> None:
    op.drop_index("ix_juror_assignments_category_id", table_name="juror_assignments")
    op.drop_index("ix_juror_assignments_juror_id", table_name="juror_assignments")
    op.drop_index("ix_juror_assignments_public_id", table_name="juror_assignments")
    op.drop_table("juror_assignments")
    op.drop_index("ix_hackathon_jurors_user_id", table_name="hackathon_jurors")
    op.drop_index("ix_hackathon_jurors_hackathon_id", table_name="hackathon_jurors")
    op.drop_index("ix_hackathon_jurors_public_id", table_name="hackathon_jurors")
    op.drop_table("hackathon_jurors")
