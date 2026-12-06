import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from src.hackathons.models import Hackathon
from src.registration.models import Registration, RegistrationStatus
from src.schedule.models import ScheduleItem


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
