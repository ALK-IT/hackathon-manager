import uuid
from datetime import UTC, datetime

from sqlalchemy.exc import SQLAlchemyError

from src.auth.models import User
from src.hackathons.access import can_manage_hackathon
from src.hackathons.exceptions import HackathonNotFoundError
from src.hackathons.models import Hackathon
from src.hackathons.repository import HackathonRepository
from src.notifications.service import NotificationService
from src.schedule.exceptions import (
    InvalidScheduleItemError,
    ScheduleItemNotFoundError,
    SchedulePermissionDeniedError,
)
from src.schedule.models import ScheduleItem
from src.schedule.repository import ScheduleRepository
from src.schedule.schemas import ScheduleItemCreate, ScheduleItemUpdate

SCHEDULE_ITEM_ADDED_KIND = "schedule_item_added"


class ScheduleService:
    def __init__(
        self,
        repository: ScheduleRepository,
        hackathon_repository: HackathonRepository,
        notification_service: NotificationService,
    ) -> None:
        self.repository = repository
        self.hackathon_repository = hackathon_repository
        self.notification_service = notification_service

    async def list_items(
        self,
        hackathon_public_id: uuid.UUID,
        current_user: User,
    ) -> list[ScheduleItem]:
        hackathon = await self._get_hackathon(hackathon_public_id)
        return await self.repository.list_by_hackathon_id(hackathon.id)

    async def create_item(
        self,
        hackathon_public_id: uuid.UUID,
        data: ScheduleItemCreate,
        current_user: User,
    ) -> ScheduleItem:
        hackathon = await self._get_managed_hackathon(hackathon_public_id, current_user)
        self._validate_window(data.starts_at, data.ends_at, hackathon)
        item = ScheduleItem(
            hackathon_id=hackathon.id,
            title=data.title,
            description=data.description,
            starts_at=data.starts_at,
            ends_at=data.ends_at,
            location=data.location,
            kind=data.kind,
        )
        try:
            await self.repository.add(item)
            user_ids = await self.repository.list_accepted_participant_user_ids(
                hackathon.id
            )
            if user_ids:
                await self.notification_service.notify_schedule_item_added(
                    user_ids=user_ids,
                    hackathon_name=hackathon.name,
                    hackathon_public_id=hackathon.public_id,
                    item_title=item.title,
                )
            await self.repository.commit()
            return item
        except SQLAlchemyError:
            await self.repository.rollback()
            raise

    async def update_item(
        self,
        hackathon_public_id: uuid.UUID,
        item_public_id: uuid.UUID,
        data: ScheduleItemUpdate,
        current_user: User,
    ) -> ScheduleItem:
        hackathon = await self._get_managed_hackathon(hackathon_public_id, current_user)
        item = await self._get_item(item_public_id, hackathon_public_id)
        updates = data.model_dump(exclude_unset=True)
        starts_at = updates.get("starts_at", item.starts_at)
        ends_at = updates.get("ends_at", item.ends_at)
        self._validate_window(starts_at, ends_at, hackathon)
        for field, value in updates.items():
            setattr(item, field, value)
        try:
            await self.repository.commit()
            await self.repository.refresh_updated_at(item)
            return item
        except SQLAlchemyError:
            await self.repository.rollback()
            raise

    async def delete_item(
        self,
        hackathon_public_id: uuid.UUID,
        item_public_id: uuid.UUID,
        current_user: User,
    ) -> None:
        await self._get_managed_hackathon(hackathon_public_id, current_user)
        item = await self._get_item(item_public_id, hackathon_public_id)
        try:
            await self.repository.delete(item)
            await self.repository.commit()
        except SQLAlchemyError:
            await self.repository.rollback()
            raise

    @staticmethod
    def _validate_window(starts_at: datetime, ends_at: datetime, hackathon: Hackathon) -> None:
        if not (hackathon.start_date < starts_at and ends_at <= hackathon.end_date):
            raise InvalidScheduleItemError()

    async def _get_hackathon(self, public_id: uuid.UUID) -> Hackathon:
        hackathon = await self.hackathon_repository.get_active_by_public_id(public_id)
        if hackathon is None:
            raise HackathonNotFoundError()
        return hackathon

    async def _get_managed_hackathon(
        self,
        public_id: uuid.UUID,
        current_user: User,
    ) -> Hackathon:
        hackathon = await self._get_hackathon(public_id)
        if not can_manage_hackathon(hackathon, current_user):
            raise SchedulePermissionDeniedError()
        return hackathon

    async def _get_item(
        self,
        item_public_id: uuid.UUID,
        hackathon_public_id: uuid.UUID,
    ) -> ScheduleItem:
        item = await self.repository.get_by_public_id_and_hackathon(
            item_public_id,
            hackathon_public_id,
        )
        if item is None:
            raise ScheduleItemNotFoundError()
        return item
