import uuid
from datetime import datetime

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from src.auth.models import User
from src.competition.models import CompetitionCategory, CompetitionEntry, CompetitionVote
from src.hackathons.models import Hackathon
from src.registration.models import Registration, RegistrationStatus
from src.teams.models import Team


class CompetitionRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def list_categories_by_hackathon_id(
        self,
        hackathon_id: int,
        *,
        visible_before: datetime | None = None,
    ) -> list[CompetitionCategory]:
        statement = select(CompetitionCategory).where(
            CompetitionCategory.hackathon_id == hackathon_id
        )
        if visible_before is not None:
            statement = statement.where(CompetitionCategory.visible_from <= visible_before)
        result = await self.session.scalars(
            statement.order_by(CompetitionCategory.created_at, CompetitionCategory.id)
        )
        return list(result.all())

    async def get_category_by_public_id_and_hackathon(
        self,
        category_public_id: uuid.UUID,
        hackathon_public_id: uuid.UUID,
    ) -> CompetitionCategory | None:
        result = await self.session.scalars(
            select(CompetitionCategory)
            .join(CompetitionCategory.hackathon)
            .where(
                CompetitionCategory.public_id == category_public_id,
                Hackathon.public_id == hackathon_public_id,
                Hackathon.is_deleted.is_(False),
            )
        )
        return result.one_or_none()

    async def get_category_by_name(
        self,
        hackathon_id: int,
        name: str,
    ) -> CompetitionCategory | None:
        result = await self.session.scalars(
            select(CompetitionCategory).where(
                CompetitionCategory.hackathon_id == hackathon_id,
                CompetitionCategory.name == name,
            )
        )
        return result.one_or_none()

    async def list_accepted_participant_recipients(
        self, hackathon_id: int
    ) -> list[tuple[int, str]]:
        result = await self.session.execute(
            select(Registration.user_id, User.email)
            .join(User, Registration.user_id == User.id)
            .where(
                Registration.hackathon_id == hackathon_id,
                Registration.status == RegistrationStatus.ACCEPTED,
            )
        )
        return list(result.tuples().all())

    async def add_category(self, category: CompetitionCategory) -> CompetitionCategory:
        self.session.add(category)
        await self.session.flush()
        return category

    async def delete_category(self, category: CompetitionCategory) -> None:
        await self.session.delete(category)
        await self.session.flush()

    async def get_entry(
        self,
        category_id: int,
        team_id: int,
    ) -> CompetitionEntry | None:
        result = await self.session.scalars(
            select(CompetitionEntry)
            .where(
                CompetitionEntry.category_id == category_id,
                CompetitionEntry.team_id == team_id,
            )
            .options(
                selectinload(CompetitionEntry.team),
                selectinload(CompetitionEntry.submitted_by),
                selectinload(CompetitionEntry.evaluated_by),
            )
        )
        return result.unique().one_or_none()

    async def get_entry_for_team_public_id(
        self,
        category_id: int,
        team_public_id: uuid.UUID,
    ) -> CompetitionEntry | None:
        result = await self.session.scalars(
            select(CompetitionEntry)
            .join(CompetitionEntry.team)
            .where(
                CompetitionEntry.category_id == category_id,
                Team.public_id == team_public_id,
            )
            .options(
                selectinload(CompetitionEntry.team),
                selectinload(CompetitionEntry.submitted_by),
                selectinload(CompetitionEntry.evaluated_by),
            )
        )
        return result.unique().one_or_none()

    async def list_entries(
        self,
        category_id: int,
    ) -> tuple[list[CompetitionEntry], int]:
        total = await self.session.scalar(
            select(func.count(CompetitionEntry.id)).where(
                CompetitionEntry.category_id == category_id
            )
        )
        result = await self.session.scalars(
            select(CompetitionEntry)
            .where(CompetitionEntry.category_id == category_id)
            .options(
                selectinload(CompetitionEntry.team),
                selectinload(CompetitionEntry.submitted_by),
                selectinload(CompetitionEntry.evaluated_by),
            )
            .order_by(CompetitionEntry.created_at, CompetitionEntry.id)
        )
        return list(result.unique().all()), int(total or 0)

    async def get_vote(self, category_id: int, user_id: int) -> CompetitionVote | None:
        result = await self.session.scalars(
            select(CompetitionVote)
            .where(
                CompetitionVote.category_id == category_id,
                CompetitionVote.user_id == user_id,
            )
            .options(
                selectinload(CompetitionVote.category),
                selectinload(CompetitionVote.entry),
            )
        )
        return result.one_or_none()

    async def get_vote_for_update(
        self, category_id: int, user_id: int
    ) -> CompetitionVote | None:
        result = await self.session.scalars(
            select(CompetitionVote)
            .where(
                CompetitionVote.category_id == category_id,
                CompetitionVote.user_id == user_id,
            )
            .options(
                selectinload(CompetitionVote.category),
                selectinload(CompetitionVote.entry),
            )
            .with_for_update()
        )
        return result.unique().one_or_none()

    async def get_entry_by_public_id(
        self, entry_public_id: uuid.UUID
    ) -> CompetitionEntry | None:
        result = await self.session.scalars(
            select(CompetitionEntry)
            .where(CompetitionEntry.public_id == entry_public_id)
            .options(
                selectinload(CompetitionEntry.team),
                selectinload(CompetitionEntry.submitted_by),
                selectinload(CompetitionEntry.evaluated_by),
            )
        )
        return result.unique().one_or_none()

    async def add_vote(self, vote: CompetitionVote) -> CompetitionVote:
        self.session.add(vote)
        await self.session.flush()
        return vote

    async def delete_vote(self, vote: CompetitionVote) -> None:
        await self.session.delete(vote)
        await self.session.flush()

    async def count_votes(self, category_id: int) -> dict[int, int]:
        result = await self.session.execute(
            select(CompetitionVote.entry_id, func.count(CompetitionVote.id))
            .where(CompetitionVote.category_id == category_id)
            .group_by(CompetitionVote.entry_id)
        )
        return {entry_id: int(count) for entry_id, count in result.tuples().all()}

    async def add_entry(self, entry: CompetitionEntry) -> CompetitionEntry:
        self.session.add(entry)
        await self.session.flush()
        return entry

    async def get_entry_for_update(
        self,
        entry_public_id: uuid.UUID,
        category_id: int,
    ) -> CompetitionEntry | None:
        result = await self.session.scalars(
            select(CompetitionEntry)
            .where(
                CompetitionEntry.public_id == entry_public_id,
                CompetitionEntry.category_id == category_id,
            )
            .options(
                selectinload(CompetitionEntry.team),
                selectinload(CompetitionEntry.submitted_by),
                selectinload(CompetitionEntry.evaluated_by),
            )
            .with_for_update()
        )
        return result.unique().one_or_none()

    async def category_leaderboard(
        self,
        category_id: int,
    ) -> list[tuple[int, uuid.UUID, str, object]]:
        result = await self.session.execute(
            select(
                CompetitionEntry.id,
                Team.public_id,
                Team.name,
                CompetitionEntry.score,
            )
            .join(CompetitionEntry.team)
            .where(
                CompetitionEntry.category_id == category_id,
                CompetitionEntry.score.is_not(None),
            )
            .order_by(CompetitionEntry.score.desc(), Team.name.asc())
        )
        return list(result.tuples().all())

    async def commit(self) -> None:
        await self.session.commit()

    async def rollback(self) -> None:
        await self.session.rollback()

    async def refresh_updated_at(self, instance: CompetitionCategory | CompetitionEntry) -> None:
        await self.session.refresh(instance, attribute_names=["updated_at"])
