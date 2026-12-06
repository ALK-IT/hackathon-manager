"""add article announcements

Revision ID: 0036
Revises: 0035
"""

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy import text

from alembic import op

revision: str = "0036"
down_revision: str | None = "0035"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "articles",
        sa.Column(
            "is_announcement",
            sa.Boolean(),
            server_default=sa.text("false"),
            nullable=False,
        ),
    )
    op.execute(
        text(
            "CREATE INDEX ix_articles_announcements "
            "ON articles (hackathon_id, published_at DESC) "
            "WHERE is_announcement AND NOT is_deleted"
        )
    )


def downgrade() -> None:
    op.execute(text("DROP INDEX IF EXISTS ix_articles_announcements"))
    op.drop_column("articles", "is_announcement")
