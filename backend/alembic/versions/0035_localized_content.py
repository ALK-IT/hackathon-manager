"""add localized content columns

Revision ID: 0035
Revises: 0034
"""

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy import text

from alembic import op

revision: str = "0035"
down_revision: str | None = "0034"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

COLUMNS = [
    ("articles", "title", "title_i18n"),
    ("articles", "content", "content_i18n"),
    ("competition_categories", "name", "name_i18n"),
    ("competition_categories", "description", "description_i18n"),
    ("schedule_items", "title", "title_i18n"),
    ("schedule_items", "description", "description_i18n"),
]


def upgrade() -> None:
    for table, base, i18n in COLUMNS:
        op.add_column(
            table,
            sa.Column(
                i18n,
                sa.JSON(),
                server_default=sa.text("'{}'::jsonb"),
                nullable=False,
            ),
        )
        op.execute(
            text(
                f"UPDATE {table} "
                f"SET {i18n} = jsonb_build_object('pl', {base}, 'en', {base})"
            )
        )


def downgrade() -> None:
    for table, _base, i18n in reversed(COLUMNS):
        op.drop_column(table, i18n)
