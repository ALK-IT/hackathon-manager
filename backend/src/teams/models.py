import uuid
from datetime import datetime
from enum import Enum
from typing import TYPE_CHECKING

from sqlalchemy import (
    Boolean,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    UniqueConstraint,
    func,
)
from sqlalchemy import (
    Enum as SqlEnum,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from src.models import Base

if TYPE_CHECKING:
    from src.auth.models import User
    from src.competition.models import CompetitionEntry
    from src.hackathon_tasks.models import TaskSubmission
    from src.hackathons.models import Hackathon
    from src.registration.models import Registration
    from src.resources.models import ResourceAssignment


class Team(Base):
    __tablename__ = "teams"

    __table_args__ = (
        UniqueConstraint(
            "hackathon_id",
            "name",
            name="uq_team_hackathon_name",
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
    hackathon_id: Mapped[int] = mapped_column(
        ForeignKey("hackathons.id", ondelete="RESTRICT"),
        index=True,
        nullable=False,
    )
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    join_code: Mapped[str] = mapped_column(String(8), nullable=False, unique=True)
    recruiting: Mapped[bool] = mapped_column(
        Boolean,
        default=False,
        server_default="false",
        nullable=False,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    hackathon: Mapped["Hackathon"] = relationship(back_populates="teams")

    registrations: Mapped[list["Registration"]] = relationship(back_populates="team")
    resource_assignments: Mapped[list["ResourceAssignment"]] = relationship(
        back_populates="team",
        passive_deletes=True,
    )
    task_submissions: Mapped[list["TaskSubmission"]] = relationship(
        back_populates="team",
        passive_deletes=True,
    )
    competition_entries: Mapped[list["CompetitionEntry"]] = relationship(
        back_populates="team",
        passive_deletes=True,
    )
    applications: Mapped[list["TeamApplication"]] = relationship(
        back_populates="team",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )


APPLICATION_STATUSES = ("pending", "accepted", "declined")


class TeamApplicationStatus(str, Enum):
    PENDING = "pending"
    ACCEPTED = "accepted"
    DECLINED = "declined"


class TeamApplication(Base):
    __tablename__ = "team_applications"
    __table_args__ = (
        UniqueConstraint(
            "team_id",
            "user_id",
            name="uq_team_application_team_user",
        ),
        Index("ix_team_applications_public_id", "public_id", unique=True),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    public_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        default=uuid.uuid4,
        unique=True,
        nullable=False,
    )
    team_id: Mapped[int] = mapped_column(
        ForeignKey("teams.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    status: Mapped[TeamApplicationStatus] = mapped_column(
        SqlEnum(TeamApplicationStatus, name="team_application_status"),
        default=TeamApplicationStatus.PENDING,
        nullable=False,
    )
    message: Mapped[str | None] = mapped_column(String(500), nullable=True)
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

    team: Mapped["Team"] = relationship(back_populates="applications")
    user: Mapped["User"] = relationship()
