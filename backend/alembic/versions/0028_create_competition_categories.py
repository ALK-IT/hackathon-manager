"""create competition categories and entries

Revision ID: 0028
Revises: 0027
"""

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "0028"
down_revision: str | None = "0027"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "competition_categories",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column(
            "public_id",
            postgresql.UUID(as_uuid=True),
            nullable=False,
        ),
        sa.Column("hackathon_id", sa.Integer(), nullable=False),
        sa.Column("name", sa.String(length=200), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column(
            "criteria",
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'[]'::jsonb"),
            nullable=False,
        ),
        sa.Column("visible_from", sa.DateTime(timezone=True), nullable=False),
        sa.Column("submission_deadline", sa.DateTime(timezone=True), nullable=False),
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
        sa.ForeignKeyConstraint(
            ["hackathon_id"],
            ["hackathons.id"],
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "hackathon_id",
            "name",
            name="uq_competition_category_name",
        ),
    )
    op.create_index(
        "ix_competition_categories_public_id",
        "competition_categories",
        ["public_id"],
        unique=True,
    )
    op.create_index(
        "ix_competition_categories_hackathon_id",
        "competition_categories",
        ["hackathon_id"],
    )

    op.create_table(
        "competition_entries",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column(
            "public_id",
            postgresql.UUID(as_uuid=True),
            nullable=False,
        ),
        sa.Column("category_id", sa.Integer(), nullable=False),
        sa.Column("team_id", sa.Integer(), nullable=False),
        sa.Column("github_url", sa.String(length=500), nullable=False),
        sa.Column("submitted_by_id", sa.Integer(), nullable=True),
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
        sa.ForeignKeyConstraint(
            ["category_id"],
            ["competition_categories.id"],
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["team_id"],
            ["teams.id"],
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["submitted_by_id"],
            ["users.id"],
            ondelete="SET NULL",
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "category_id",
            "team_id",
            name="uq_competition_entry_category_team",
        ),
    )
    op.create_index(
        "ix_competition_entries_public_id",
        "competition_entries",
        ["public_id"],
        unique=True,
    )
    op.create_index("ix_competition_entries_category_id", "competition_entries", ["category_id"])
    op.create_index("ix_competition_entries_team_id", "competition_entries", ["team_id"])
    op.create_index(
        "ix_competition_entries_submitted_by_id", "competition_entries", ["submitted_by_id"]
    )


def downgrade() -> None:
    op.drop_index("ix_competition_entries_submitted_by_id", table_name="competition_entries")
    op.drop_index("ix_competition_entries_team_id", table_name="competition_entries")
    op.drop_index("ix_competition_entries_category_id", table_name="competition_entries")
    op.drop_index("ix_competition_entries_public_id", table_name="competition_entries")
    op.drop_table("competition_entries")
    op.drop_index("ix_competition_categories_hackathon_id", table_name="competition_categories")
    op.drop_index("ix_competition_categories_public_id", table_name="competition_categories")
    op.drop_table("competition_categories")
