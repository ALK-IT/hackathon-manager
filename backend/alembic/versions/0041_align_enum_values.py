"""align enum values with model names

Revision ID: 0041
Revises: 0040
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0041"
down_revision: str | None = "0040"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def _rename_enum(old: str, new_values: str) -> None:
    temporary = f"{old}__old"
    op.execute(f"ALTER TYPE {old} RENAME TO {temporary}")
    op.execute(f"CREATE TYPE {old} AS ENUM ({new_values})")


def upgrade() -> None:
    _rename_enum("schedule_signup_status", "'SIGNED_UP', 'WAITLISTED'")
    op.execute(
        "ALTER TABLE schedule_signups "
        "ALTER COLUMN status DROP DEFAULT"
    )
    op.execute(
        "ALTER TABLE schedule_signups "
        "ALTER COLUMN status TYPE schedule_signup_status "
        "USING (upper(status::text))::schedule_signup_status"
    )
    op.execute(
        "ALTER TABLE schedule_signups "
        "ALTER COLUMN status SET DEFAULT 'SIGNED_UP'"
    )
    op.execute("DROP TYPE schedule_signup_status__old")

    _rename_enum("team_application_status", "'PENDING', 'ACCEPTED', 'DECLINED'")
    op.execute(
        "ALTER TABLE team_applications "
        "ALTER COLUMN status DROP DEFAULT"
    )
    op.execute(
        "ALTER TABLE team_applications "
        "ALTER COLUMN status TYPE team_application_status "
        "USING (upper(status::text))::team_application_status"
    )
    op.execute(
        "ALTER TABLE team_applications "
        "ALTER COLUMN status SET DEFAULT 'PENDING'"
    )
    op.execute("DROP TYPE team_application_status__old")


def downgrade() -> None:
    _rename_enum("team_application_status", "'pending', 'accepted', 'declined'")
    op.execute(
        "ALTER TABLE team_applications "
        "ALTER COLUMN status DROP DEFAULT"
    )
    op.execute(
        "ALTER TABLE team_applications "
        "ALTER COLUMN status TYPE team_application_status "
        "USING (lower(status::text))::team_application_status"
    )
    op.execute(
        "ALTER TABLE team_applications "
        "ALTER COLUMN status SET DEFAULT 'pending'"
    )
    op.execute("DROP TYPE team_application_status__old")

    _rename_enum("schedule_signup_status", "'signed_up', 'waitlisted'")
    op.execute(
        "ALTER TABLE schedule_signups "
        "ALTER COLUMN status DROP DEFAULT"
    )
    op.execute(
        "ALTER TABLE schedule_signups "
        "ALTER COLUMN status TYPE schedule_signup_status "
        "USING (lower(status::text))::schedule_signup_status"
    )
    op.execute(
        "ALTER TABLE schedule_signups "
        "ALTER COLUMN status SET DEFAULT 'signed_up'"
    )
    op.execute("DROP TYPE schedule_signup_status__old")
