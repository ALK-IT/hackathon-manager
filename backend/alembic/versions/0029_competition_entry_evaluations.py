"""add competition entry evaluations and category results visibility

Revision ID: 0029
Revises: 0028
"""

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "0029"
down_revision: str | None = "0028"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "competition_categories",
        sa.Column(
            "results_visible",
            sa.Boolean(),
            server_default=sa.text("false"),
            nullable=False,
        ),
    )
    op.add_column("competition_entries", sa.Column("score", sa.Numeric(10, 2), nullable=True))
    op.add_column(
        "competition_entries",
        sa.Column(
            "criterion_scores",
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'[]'::jsonb"),
            nullable=False,
        ),
    )
    op.add_column("competition_entries", sa.Column("feedback", sa.Text(), nullable=True))
    op.add_column(
        "competition_entries",
        sa.Column("evaluated_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.add_column(
        "competition_entries",
        sa.Column("evaluated_by_id", sa.Integer(), nullable=True),
    )
    op.create_foreign_key(
        "fk_competition_entries_evaluated_by_id_users",
        "competition_entries",
        "users",
        ["evaluated_by_id"],
        ["id"],
        ondelete="SET NULL",
    )
    op.create_index(
        "ix_competition_entries_evaluated_by_id",
        "competition_entries",
        ["evaluated_by_id"],
    )


def downgrade() -> None:
    op.drop_index("ix_competition_entries_evaluated_by_id", table_name="competition_entries")
    op.drop_constraint(
        "fk_competition_entries_evaluated_by_id_users",
        "competition_entries",
        type_="foreignkey",
    )
    op.drop_column("competition_entries", "evaluated_by_id")
    op.drop_column("competition_entries", "evaluated_at")
    op.drop_column("competition_entries", "feedback")
    op.drop_column("competition_entries", "criterion_scores")
    op.drop_column("competition_entries", "score")
    op.drop_column("competition_categories", "results_visible")
