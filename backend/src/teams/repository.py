import uuid

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from src.auth.models import User
from src.registration.models import Registration, RegistrationStatus
from src.teams.models import Team, TeamApplication


class TeamRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def get_by_join_code(self, join_code: str, hackathon_id: int) -> Team | None:
        return await self.session.scalar(
            select(Team).where(Team.join_code == join_code, Team.hackathon_id == hackathon_id)
        )

    async def lock_teams(self, team_ids: list[int]) -> list[Team]:
        result = await self.session.scalars(
            select(Team)
            .where(Team.id.in_(team_ids))
            .order_by(Team.id)
            .with_for_update()
            .execution_options(populate_existing=True)
        )
        return list(result.all())

    async def has_history(self, team_id: int) -> bool:
        return bool(
            await self.session.scalar(
                select(Team.id).where(
                    Team.id == team_id,
                    Team.resource_assignments.any() | Team.task_submissions.any(),
                )
            )
        )

    async def get_by_join_code_for_update(
        self,
        join_code: str,
        hackathon_id: int,
    ) -> Team | None:
        statement = (
            select(Team)
            .where(
                Team.join_code == join_code,
                Team.hackathon_id == hackathon_id,
            )
            .with_for_update()
        )
        result = await self.session.execute(statement)
        return result.scalar_one_or_none()

    async def get_by_id_for_update(self, team_id: int) -> Team | None:
        result = await self.session.execute(
            select(Team).where(Team.id == team_id).with_for_update()
        )
        return result.scalar_one_or_none()

    async def count_active_members(self, team_id: int) -> int:
        statement = select(func.count(Registration.id)).where(
            Registration.team_id == team_id,
            Registration.status.in_([RegistrationStatus.PENDING, RegistrationStatus.ACCEPTED]),
        )
        result = await self.session.execute(statement)
        return result.scalar_one()

    async def count_registrations(self, team_id: int) -> int:
        statement = select(func.count(Registration.id)).where(Registration.team_id == team_id)
        result = await self.session.execute(statement)
        return result.scalar_one()

    async def get_members(self, team_id: int) -> list[User]:
        statement = (
            select(User)
            .join(Registration, Registration.user_id == User.id)
            .where(
                Registration.team_id == team_id, Registration.status == RegistrationStatus.ACCEPTED
            )
            .order_by(User.name, User.id)
        )
        result = await self.session.execute(statement)
        return list(result.scalars().all())

    async def get_teams(
        self,
        hackathon_id: int,
        *,
        limit: int = 50,
        offset: int = 0,
    ) -> tuple[list[Team], int]:
        total = await self.session.scalar(
            select(func.count(Team.id)).where(Team.hackathon_id == hackathon_id)
        )
        statement = (
            select(Team)
            .where(Team.hackathon_id == hackathon_id)
            .order_by(Team.name, Team.id)
            .limit(limit)
            .offset(offset)
            .options(
                selectinload(
                    Team.registrations.and_(Registration.status == RegistrationStatus.ACCEPTED)
                ).selectinload(Registration.user)
            )
        )
        result = await self.session.execute(statement)
        return list(result.scalars().all()), int(total or 0)

    async def get_team_by_public_id_for_update(
        self,
        team_public_id: uuid.UUID,
        hackathon_id: int,
    ) -> Team | None:
        result = await self.session.scalars(
            select(Team)
            .where(
                Team.public_id == team_public_id,
                Team.hackathon_id == hackathon_id,
            )
            .options(
                selectinload(
                    Team.registrations.and_(Registration.status == RegistrationStatus.ACCEPTED)
                ).selectinload(Registration.user)
            )
            .with_for_update()
        )
        return result.unique().one_or_none()

    async def get_team_by_public_id(
        self,
        team_public_id: uuid.UUID,
    ) -> Team | None:
        result = await self.session.scalars(
            select(Team)
            .where(Team.public_id == team_public_id)
            .options(
                selectinload(
                    Team.registrations.and_(Registration.status == RegistrationStatus.ACCEPTED)
                ).selectinload(Registration.user)
            )
        )
        return result.unique().one_or_none()

    async def name_taken(self, hackathon_id: int, name: str) -> bool:
        result = await self.session.scalar(
            select(func.count(Team.id)).where(
                Team.hackathon_id == hackathon_id,
                Team.name == name,
            )
        )
        return bool(result)

    async def commit(self) -> None:
        await self.session.commit()

    async def rollback(self) -> None:
        await self.session.rollback()

    async def create(self, team: Team) -> Team:
        async with self.session.begin_nested():
            self.session.add(team)
            await self.session.flush()
        return team

    async def delete(self, team: Team) -> None:
        await self.session.delete(team)
        await self.session.flush()

    async def list_recruiting_with_counts(
        self, hackathon_id: int
    ) -> list[tuple[Team, int]]:
        counts = (
            select(
                Registration.team_id,
                func.count(Registration.id).label("members"),
            )
            .where(
                Registration.team_id.is_not(None),
                Registration.status.in_(
                    [RegistrationStatus.PENDING, RegistrationStatus.ACCEPTED]
                ),
            )
            .group_by(Registration.team_id)
            .subquery()
        )
        result = await self.session.execute(
            select(Team, func.coalesce(counts.c.members, 0))
            .outerjoin(counts, counts.c.team_id == Team.id)
            .where(
                Team.hackathon_id == hackathon_id,
                Team.recruiting.is_(True),
            )
            .options(selectinload(Team.hackathon))
            .order_by(Team.name)
        )
        return [(team, int(members)) for team, members in result.all()]

    async def get_team_in_hackathon_by_public_id(
        self, team_public_id: uuid.UUID, hackathon_id: int
    ) -> Team | None:
        return await self.session.scalar(
            select(Team).where(
                Team.public_id == team_public_id,
                Team.hackathon_id == hackathon_id,
            )
        )

    async def get_application(
        self, team_id: int, user_id: int
    ) -> TeamApplication | None:
        return await self.session.scalar(
            select(TeamApplication).where(
                TeamApplication.team_id == team_id,
                TeamApplication.user_id == user_id,
            )
        )

    async def get_application_by_public_id(
        self, application_public_id: uuid.UUID
    ) -> TeamApplication | None:
        return await self.session.scalar(
            select(TeamApplication)
            .where(TeamApplication.public_id == application_public_id)
            .options(selectinload(TeamApplication.user))
        )

    async def list_applications_with_users(
        self, team_id: int
    ) -> list[TeamApplication]:
        result = await self.session.scalars(
            select(TeamApplication)
            .where(TeamApplication.team_id == team_id)
            .options(selectinload(TeamApplication.user))
            .order_by(TeamApplication.created_at, TeamApplication.id)
        )
        return list(result.all())

    async def add_application(self, application: TeamApplication) -> TeamApplication:
        self.session.add(application)
        await self.session.flush()
        return application

    async def delete_application(self, application: TeamApplication) -> None:
        await self.session.delete(application)
        await self.session.flush()

    async def get_registration_by_user_and_hackathon(
        self, user_id: int, hackathon_id: int
    ) -> Registration | None:
        return await self.session.scalar(
            select(Registration).where(
                Registration.user_id == user_id,
                Registration.hackathon_id == hackathon_id,
            )
        )
