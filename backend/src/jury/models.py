import uuid
from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import DateTime, ForeignKey, Index, Integer, UniqueConstraint, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from src.models import Base

if TYPE_CHECKING:
    from src.auth.models import User
    from src.competition.models import CompetitionCategory
    from src.hackathons.models import Hackathon


class HackathonJuror(Base):
    __tablename__ = "hackathon_jurors"
    __table_args__ = (
        UniqueConstraint("hackathon_id", "user_id", name="uq_hackathon_juror"),
        Index("ix_hackathon_jurors_public_id", "public_id", unique=True),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    public_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        default=uuid.uuid4,
        unique=True,
        nullable=False,
    )
    hackathon_id: Mapped[int] = mapped_column(
        ForeignKey("hackathons.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    hackathon: Mapped["Hackathon"] = relationship()
    user: Mapped["User"] = relationship()
    assignments: Mapped[list["JurorAssignment"]] = relationship(
        back_populates="juror",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )


class JurorAssignment(Base):
    __tablename__ = "juror_assignments"
    __table_args__ = (
        UniqueConstraint("juror_id", "category_id", name="uq_juror_assignment"),
        Index("ix_juror_assignments_public_id", "public_id", unique=True),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    public_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        default=uuid.uuid4,
        unique=True,
        nullable=False,
    )
    juror_id: Mapped[int] = mapped_column(
        ForeignKey("hackathon_jurors.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    category_id: Mapped[int] = mapped_column(
        ForeignKey("competition_categories.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    juror: Mapped["HackathonJuror"] = relationship(back_populates="assignments")
    category: Mapped["CompetitionCategory"] = relationship()
