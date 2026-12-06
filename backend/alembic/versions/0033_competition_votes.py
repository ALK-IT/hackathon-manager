"""add competition voting

Revision ID: 0033
Revises: 0032
"""

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "0033"
down_revision: str | None = "0032"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "competition_categories",
        sa.Column(
            "voting_enabled",
            sa.Boolean(),
            server_default=sa.text("false"),
            nullable=False,
        ),
    )
    op.add_column(
        "competition_categories",
        sa.Column("voting_deadline", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_table(
        "competition_votes",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("public_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("category_id", sa.Integer(), nullable=False),
        sa.Column("entry_id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column(
            "created_at",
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
            ["entry_id"],
            ["competition_entries.id"],
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["users.id"],
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "category_id",
            "user_id",
            name="uq_competition_vote_category_user",
        ),
    )
    op.create_index(
        "ix_competition_votes_public_id",
        "competition_votes",
        ["public_id"],
        unique=True,
    )
    op.create_index("ix_competition_votes_category_id", "competition_votes", ["category_id"])
    op.create_index("ix_competition_votes_entry_id", "competition_votes", ["entry_id"])
    op.create_index("ix_competition_votes_user_id", "competition_votes", ["user_id"])


def downgrade() -> None:
    op.drop_index("ix_competition_votes_user_id", table_name="competition_votes")
    op.drop_index("ix_competition_votes_entry_id", table_name="competition_votes")
    op.drop_index("ix_competition_votes_category_id", table_name="competition_votes")
    op.drop_index("ix_competition_votes_public_id", table_name="competition_votes")
    op.drop_table("competition_votes")
    op.drop_column("competition_categories", "voting_deadline")
    op.drop_column("competition_categories", "voting_enabled")
