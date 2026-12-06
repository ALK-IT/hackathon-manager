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
    ScheduleAlreadySignedUpError,
    ScheduleItemFullError,
    ScheduleItemNotFoundError,
    SchedulePermissionDeniedError,
    ScheduleSignupClosedError,
    ScheduleSignupNotFoundError,
)
from src.schedule.models import ScheduleItem, ScheduleSignup, SignupStatus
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
        items = await self.repository.list_by_hackathon_id(hackathon.id)
        counts = await self.repository.count_signups_by_hackathon_id(hackathon.id)
        for item in items:
            item.signups_count = counts.get(item.id, 0)
        return items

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
            title_i18n={"pl": data.title, "en": data.title_en or data.title},
            description_i18n={
                "pl": data.description,
                "en": data.description_en or data.description,
            },
            starts_at=data.starts_at,
            ends_at=data.ends_at,
            location=data.location,
            kind=data.kind,
            capacity=data.capacity,
            registration_opens=data.registration_opens,
        )
        try:
            await self.repository.add(item)
            user_ids = await self.repository.list_accepted_participant_user_ids(hackathon.id)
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
        updates.pop("title_en", None)
        updates.pop("description_en", None)
        starts_at = updates.get("starts_at", item.starts_at)
        ends_at = updates.get("ends_at", item.ends_at)
        self._validate_window(starts_at, ends_at, hackathon)
        for field, value in updates.items():
            setattr(item, field, value)
        if "title_en" in data.model_fields_set:
            item.title_i18n = {"pl": item.title, "en": data.title_en or item.title}
        elif "title" in data.model_fields_set:
            item.title_i18n = {**item.title_i18n, "pl": item.title}
        if "description_en" in data.model_fields_set:
            item.description_i18n = {
                "pl": item.description,
                "en": data.description_en or item.description,
            }
        elif "description" in data.model_fields_set:
            item.description_i18n = {**item.description_i18n, "pl": item.description}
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

    async def _promote_first_waitlisted(
        self,
        item: ScheduleItem,
        hackathon: Hackathon,
    ) -> None:
        promoted = await self.repository.first_waitlisted_for_update(item.id)
        if promoted is None:
            return
        promoted.status = SignupStatus.SIGNED_UP
        promoted.position = None
        await self.notification_service.notify_signup_promoted(
            user_id=promoted.user_id,
            hackathon_name=hackathon.name,
            hackathon_public_id=hackathon.public_id,
            item_title=item.title,
        )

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

    async def build_ics(self, hackathon_public_id: uuid.UUID) -> str:
        hackathon = await self._get_hackathon(hackathon_public_id)
        items = await self.repository.list_by_hackathon_id(hackathon.id)
        lines = [
            "BEGIN:VCALENDAR",
            "VERSION:2.0",
            "PRODID:-//Hackathon Manager//Schedule//PL",
            "CALSCALE:GREGORIAN",
            "METHOD:PUBLISH",
            f"X-WR-CALNAME:{_escape_ics(hackathon.name)}",
        ]
        for item in items:
            lines.extend(
                [
                    "BEGIN:VEVENT",
                    f"UID:{item.public_id}@hackathon-manager",
                    "DTSTAMP:" + item.created_at.astimezone(UTC).strftime("%Y%m%dT%H%M%SZ"),
                    "DTSTART:" + item.starts_at.astimezone(UTC).strftime("%Y%m%dT%H%M%SZ"),
                    "DTEND:" + item.ends_at.astimezone(UTC).strftime("%Y%m%dT%H%M%SZ"),
                    f"SUMMARY:{_escape_ics(item.title)}",
                ]
            )
            if item.location:
                lines.append(f"LOCATION:{_escape_ics(item.location)}")
            description = _escape_ics(item.description + "\nType: " + item.kind)
            lines.append(f"DESCRIPTION:{description}")
            lines.append("END:VEVENT")
        lines.append("END:VCALENDAR")
        return "\r\n".join(lines) + "\r\n"

    async def signup(
        self,
        hackathon_public_id: uuid.UUID,
        item_public_id: uuid.UUID,
        current_user: User,
    ) -> ScheduleSignup:
        await self._get_hackathon(hackathon_public_id)
        item = await self._get_item(item_public_id, hackathon_public_id)
        if not item.registration_opens:
            raise ScheduleSignupClosedError()
        existing = await self.repository.get_signup(item.id, current_user.id)
        if existing is not None:
            raise ScheduleAlreadySignedUpError()
        waitlisted = False
        position = None
        if item.capacity is not None:
            count = await self.repository.count_signups(item.id)
            if count >= item.capacity:
                waitlisted = True
                position = await self.repository.next_waitlist_position(item.id)
        signup = ScheduleSignup(
            item_id=item.id,
            user_id=current_user.id,
            status=(
                SignupStatus.WAITLISTED if waitlisted else SignupStatus.SIGNED_UP
            ),
            position=position,
        )
        try:
            await self.repository.add_signup(signup)
            await self.repository.commit()
            return signup
        except SQLAlchemyError:
            await self.repository.rollback()
            raise

    async def cancel_signup(
        self,
        hackathon_public_id: uuid.UUID,
        item_public_id: uuid.UUID,
        current_user: User,
    ) -> None:
        hackathon = await self._get_hackathon(hackathon_public_id)
        item = await self._get_item(item_public_id, hackathon_public_id)
        signup = await self.repository.get_signup(item.id, current_user.id)
        if signup is None:
            raise ScheduleSignupNotFoundError()
        try:
            await self.repository.delete_signup(signup)
            if (
                signup.status == SignupStatus.SIGNED_UP
                and item.capacity is not None
            ):
                await self._promote_first_waitlisted(item, hackathon)
            await self.repository.commit()
        except SQLAlchemyError:
            await self.repository.rollback()
            raise

    async def list_signups(
        self,
        hackathon_public_id: uuid.UUID,
        item_public_id: uuid.UUID,
        current_user: User,
    ) -> list[ScheduleSignup]:
        await self._get_managed_hackathon(hackathon_public_id, current_user)
        item = await self._get_item(item_public_id, hackathon_public_id)
        return await self.repository.list_signups_with_users(item.id)


def _escape_ics(value: str) -> str:
    escaped = (
        value.replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,").replace("\n", "\\n")
    )
    return escaped
