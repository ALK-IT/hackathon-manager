import uuid

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from src.hackathons.models import Hackathon
from src.registration.models import Registration, RegistrationStatus
from src.schedule.models import ScheduleItem, ScheduleSignup, SignupStatus


class ScheduleRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def list_by_hackathon_id(self, hackathon_id: int) -> list[ScheduleItem]:
        result = await self.session.scalars(
            select(ScheduleItem)
            .where(ScheduleItem.hackathon_id == hackathon_id)
            .order_by(ScheduleItem.starts_at, ScheduleItem.id)
        )
        return list(result.all())

    async def get_by_public_id_and_hackathon(
        self,
        item_public_id: uuid.UUID,
        hackathon_public_id: uuid.UUID,
    ) -> ScheduleItem | None:
        result = await self.session.scalars(
            select(ScheduleItem)
            .join(ScheduleItem.hackathon)
            .where(
                ScheduleItem.public_id == item_public_id,
                Hackathon.public_id == hackathon_public_id,
                Hackathon.is_deleted.is_(False),
            )
        )
        return result.one_or_none()

    async def list_accepted_participant_user_ids(self, hackathon_id: int) -> list[int]:
        result = await self.session.scalars(
            select(Registration.user_id).where(
                Registration.hackathon_id == hackathon_id,
                Registration.status == RegistrationStatus.ACCEPTED,
            )
        )
        return list(result.all())

    async def add(self, item: ScheduleItem) -> ScheduleItem:
        self.session.add(item)
        await self.session.flush()
        return item

    async def delete(self, item: ScheduleItem) -> None:
        await self.session.delete(item)
        await self.session.flush()

    async def commit(self) -> None:
        await self.session.commit()

    async def rollback(self) -> None:
        await self.session.rollback()

    async def refresh_updated_at(self, instance: ScheduleItem) -> None:
        await self.session.refresh(instance, attribute_names=["updated_at"])

    async def count_signups_by_hackathon_id(self, hackathon_id: int) -> dict[int, int]:
        result = await self.session.execute(
            select(ScheduleSignup.item_id, func.count(ScheduleSignup.id))
            .join(ScheduleSignup.item)
            .where(
                ScheduleItem.hackathon_id == hackathon_id,
                ScheduleSignup.status == SignupStatus.SIGNED_UP,
            )
            .group_by(ScheduleSignup.item_id)
        )
        return {item_id: count for item_id, count in result.all()}

    async def get_signup(self, item_id: int, user_id: int) -> ScheduleSignup | None:
        result = await self.session.scalars(
            select(ScheduleSignup).where(
                ScheduleSignup.item_id == item_id,
                ScheduleSignup.user_id == user_id,
            )
        )
        return result.one_or_none()

    async def count_signups(self, item_id: int) -> int:
        result = await self.session.scalar(
            select(func.count(ScheduleSignup.id)).where(
                ScheduleSignup.item_id == item_id,
                ScheduleSignup.status == SignupStatus.SIGNED_UP,
            )
        )
        return int(result or 0)

    async def next_waitlist_position(self, item_id: int) -> int:
        result = await self.session.scalar(
            select(func.max(ScheduleSignup.position)).where(
                ScheduleSignup.item_id == item_id,
                ScheduleSignup.status == SignupStatus.WAITLISTED,
            )
        )
        return int(result or 0) + 1

    async def first_waitlisted_for_update(
        self, item_id: int
    ) -> ScheduleSignup | None:
        result = await self.session.scalars(
            select(ScheduleSignup)
            .where(
                ScheduleSignup.item_id == item_id,
                ScheduleSignup.status == SignupStatus.WAITLISTED,
            )
            .order_by(ScheduleSignup.position, ScheduleSignup.id)
            .with_for_update()
        )
        return result.first()

    async def add_signup(self, signup: ScheduleSignup) -> ScheduleSignup:
        self.session.add(signup)
        await self.session.flush()
        return signup

    async def delete_signup(self, signup: ScheduleSignup) -> None:
        await self.session.delete(signup)
        await self.session.flush()

    async def list_signups_with_users(self, item_id: int) -> list[ScheduleSignup]:
        from sqlalchemy.orm import selectinload

        result = await self.session.scalars(
            select(ScheduleSignup)
            .where(ScheduleSignup.item_id == item_id)
            .options(selectinload(ScheduleSignup.user))
            .order_by(ScheduleSignup.created_at, ScheduleSignup.id)
        )
        return list(result.all())
