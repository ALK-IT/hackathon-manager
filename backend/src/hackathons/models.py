import uuid
from datetime import UTC, datetime
from typing import TYPE_CHECKING

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Table,
    Text,
    func,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from src.models import Base

if TYPE_CHECKING:
    from src.articles.models import Article
    from src.attendance.models import CheckInSession
    from src.auth.models import User
    from src.competition.models import CompetitionCategory
    from src.hackathon_tasks.models import HackathonTask
    from src.registration.models import Registration, RegistrationQuestion
    from src.resources.models import Resource
    from src.schedule.models import ScheduleItem
    from src.teams.models import Team


hackathon_co_organizers = Table(
    "hackathon_co_organizers",
    Base.metadata,
    Column(
        "hackathon_id",
        ForeignKey("hackathons.id", ondelete="CASCADE"),
        primary_key=True,
    ),
    Column(
        "user_id",
        ForeignKey("users.id", ondelete="CASCADE"),
        primary_key=True,
    ),
)


class Hackathon(Base):
    __tablename__ = "hackathons"
    __table_args__ = (
        CheckConstraint("end_date > start_date", name="ck_hackathons_date_range"),
        CheckConstraint(
            "registration_deadline < start_date",
            name="ck_hackathons_registration_deadline_before_start",
        ),
        CheckConstraint(
            "registration_opens_at < registration_deadline",
            name="ck_hackathons_registration_window",
        ),
        CheckConstraint(
            "capacity IS NULL OR capacity >= 1",
            name="ck_hackathons_capacity_positive",
        ),
        CheckConstraint(
            "max_team_size >= 1",
            name="ck_hackathons_max_team_size_positive",
        ),
        CheckConstraint(
            "capacity IS NULL OR max_team_size <= capacity",
            name="ck_hackathons_team_size_within_capacity",
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    public_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        default=uuid.uuid4,
        unique=True,
        index=True,
        nullable=False,
    )
    organizer_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT"),
        index=True,
        nullable=False,
    )
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, default="", nullable=False)
    start_date: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    end_date: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    registration_deadline: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
    )
    registration_opens_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
    )
    registration_open: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    capacity: Mapped[int | None] = mapped_column(Integer, nullable=True)
    max_team_size: Mapped[int] = mapped_column(Integer, nullable=False)
    teams_enabled: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    leaderboard_visible_to_participants: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default="false", nullable=False
    )
    is_deleted: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    organizer: Mapped["User"] = relationship(
        back_populates="organized_hackathons",
        foreign_keys=[organizer_id],
    )
    co_organizers: Mapped[list["User"]] = relationship(
        secondary=hackathon_co_organizers,
        back_populates="co_organized_hackathons",
    )
    questions: Mapped[list["RegistrationQuestion"]] = relationship(
        back_populates="hackathon",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    registrations: Mapped[list["Registration"]] = relationship(
        back_populates="hackathon",
        passive_deletes=True,
    )
    teams: Mapped[list["Team"]] = relationship(
        back_populates="hackathon",
        passive_deletes=True,
    )
    resources: Mapped[list["Resource"]] = relationship(
        back_populates="hackathon",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    tasks: Mapped[list["HackathonTask"]] = relationship(
        back_populates="hackathon",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    check_in_sessions: Mapped[list["CheckInSession"]] = relationship(
        back_populates="hackathon",
        passive_deletes=True,
    )
    articles: Mapped[list["Article"]] = relationship(
        back_populates="hackathon",
        passive_deletes=True,
    )
    competition_categories: Mapped[list["CompetitionCategory"]] = relationship(
        back_populates="hackathon",
        passive_deletes=True,
    )
    schedule_items: Mapped[list["ScheduleItem"]] = relationship(
        back_populates="hackathon",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )

    def is_registration_open_at(self, moment: datetime | None = None) -> bool:
        checked_at = moment or datetime.now(UTC)
        return (
            self.registration_open
            and self.registration_opens_at <= checked_at < self.registration_deadline
        )

    def allows_registration_status_changes_at(self, moment: datetime | None = None) -> bool:
        checked_at = moment or datetime.now(UTC)
        return checked_at < self.end_date
