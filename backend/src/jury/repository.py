import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from src.auth.models import User
from src.competition.models import CompetitionCategory
from src.hackathons.models import Hackathon
from src.jury.models import HackathonJuror, JurorAssignment


class JuryRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def get_user_by_email(self, email: str) -> User | None:
        result = await self.session.scalars(select(User).where(User.email == email))
        return result.one_or_none()

    async def list_jurors(self, hackathon_id: int) -> list[HackathonJuror]:
        result = await self.session.scalars(
            select(HackathonJuror)
            .where(HackathonJuror.hackathon_id == hackathon_id)
            .options(
                selectinload(HackathonJuror.user),
                selectinload(HackathonJuror.assignments).selectinload(
                    JurorAssignment.category
                ),
            )
            .order_by(HackathonJuror.id)
        )
        return list(result.unique().all())

    async def get_juror_by_public_id(
        self,
        juror_public_id: uuid.UUID,
        hackathon_public_id: uuid.UUID,
    ) -> HackathonJuror | None:
        result = await self.session.scalars(
            select(HackathonJuror)
            .join(HackathonJuror.hackathon)
            .where(
                HackathonJuror.public_id == juror_public_id,
                Hackathon.public_id == hackathon_public_id,
                Hackathon.is_deleted.is_(False),
            )
            .options(
                selectinload(HackathonJuror.user),
                selectinload(HackathonJuror.assignments).selectinload(
                    JurorAssignment.category
                ),
            )
        )
        return result.unique().one_or_none()

    async def get_juror_by_user(
        self,
        hackathon_id: int,
        user_id: int,
    ) -> HackathonJuror | None:
        result = await self.session.scalars(
            select(HackathonJuror).where(
                HackathonJuror.hackathon_id == hackathon_id,
                HackathonJuror.user_id == user_id,
            )
        )
        return result.one_or_none()

    async def get_assignment(
        self,
        juror_id: int,
        category_id: int,
    ) -> JurorAssignment | None:
        result = await self.session.scalars(
            select(JurorAssignment).where(
                JurorAssignment.juror_id == juror_id,
                JurorAssignment.category_id == category_id,
            )
        )
        return result.one_or_none()

    async def is_assigned_to_category(
        self,
        hackathon_id: int,
        user_id: int,
        category_id: int,
    ) -> bool:
        result = await self.session.scalar(
            select(JurorAssignment.id)
            .join(JurorAssignment.juror)
            .where(
                HackathonJuror.hackathon_id == hackathon_id,
                HackathonJuror.user_id == user_id,
                JurorAssignment.category_id == category_id,
            )
        )
        return result is not None

    async def list_assigned_categories(
        self,
        hackathon_id: int,
        user_id: int,
    ) -> list[CompetitionCategory]:
        result = await self.session.scalars(
            select(CompetitionCategory)
            .join(JurorAssignment, JurorAssignment.category_id == CompetitionCategory.id)
            .join(JurorAssignment.juror)
            .where(
                HackathonJuror.hackathon_id == hackathon_id,
                HackathonJuror.user_id == user_id,
            )
            .order_by(CompetitionCategory.created_at, CompetitionCategory.id)
        )
        return list(result.unique().all())

    async def add(self, instance: HackathonJuror | JurorAssignment) -> None:
        self.session.add(instance)
        await self.session.flush()

    async def delete(self, instance: HackathonJuror | JurorAssignment) -> None:
        await self.session.delete(instance)
        await self.session.flush()

    async def commit(self) -> None:
        await self.session.commit()

    async def rollback(self) -> None:
        await self.session.rollback()
