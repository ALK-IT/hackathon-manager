import uuid

from src.auth.models import User
from src.notifications.exceptions import NotificationNotFoundError
from src.notifications.models import Notification
from src.notifications.preferences_repository import (
    NotificationPreferenceRepository,
)
from src.notifications.repository import NotificationRepository

STATUS_CHANGED_KIND = "registration_status_changed"
ARTICLE_PUBLISHED_KIND = "article_published"
TEAM_CHANGED_KIND = "team_changed"
SCHEDULE_ITEM_ADDED_KIND = "schedule_item_added"
SIGNUP_PROMOTED_KIND = "signup_promoted"
JUROR_INVITED_KIND = "juror_invited"


class NotificationService:
    def __init__(
        self,
        repository: NotificationRepository,
        preference_repository: NotificationPreferenceRepository | None = None,
    ):
        self.repository = repository
        self.preference_repository = preference_repository

    async def notify_status_changed(
        self,
        *,
        user_id: int,
        hackathon_name: str,
        hackathon_public_id: uuid.UUID,
        status: str,
    ) -> Notification:
        """Stage a status notification in the caller's transaction."""
        status_copy = {
            "accepted": (
                "Zgłoszenie zaakceptowane",
                f"Twoje zgłoszenie na {hackathon_name} zostało zaakceptowane.",
            ),
            "rejected": (
                "Zgłoszenie odrzucone",
                f"Twoje zgłoszenie na {hackathon_name} zostało odrzucone.",
            ),
        }
        title, message = status_copy[status]
        if not await self._allows(user_id, STATUS_CHANGED_KIND, "in_app"):
            return None
        notification = Notification(
            user_id=user_id,
            kind=STATUS_CHANGED_KIND,
            title=title,
            message=message,
            target_url=f"/hackathons/{hackathon_public_id}",
        )
        self.repository.add(notification)
        return notification

    async def notify_article_published(
        self,
        *,
        user_ids: list[int],
        hackathon_name: str,
        hackathon_public_id: uuid.UUID,
        article_public_id: uuid.UUID,
        article_title: str,
    ) -> list[Notification]:
        """Stage article notifications in the caller's transaction."""
        user_ids = await self._filter_allowed(user_ids, ARTICLE_PUBLISHED_KIND, "in_app")
        notifications = [
            Notification(
                user_id=user_id,
                kind=ARTICLE_PUBLISHED_KIND,
                title=article_title[:255],
                message=f"Nowy wpis w hackathonie {hackathon_name}: {article_title}",
                target_url=(f"/hackathons/{hackathon_public_id}?article={article_public_id}"),
            )
            for user_id in user_ids
        ]
        self.repository.add_all(notifications)
        return notifications

    async def notify_team_changed(
        self,
        *,
        user_id: int,
        hackathon_name: str,
        hackathon_public_id: uuid.UUID,
        team_name: str,
    ) -> Notification:
        """Stage a team-change notification in the caller's transaction."""
        notification = Notification(
            user_id=user_id,
            kind=TEAM_CHANGED_KIND,
            title="Zmiana drużyny",
            message=(
                f"Organizator przypisał Cię do drużyny „{team_name}” "
                f"w hackathonie {hackathon_name}."
            ),
            target_url=f"/hackathons/{hackathon_public_id}",
        )
        self.repository.add(notification)
        return notification

    async def notify_signup_promoted(
        self,
        *,
        user_id: int,
        hackathon_name: str,
        hackathon_public_id: uuid.UUID,
        item_title: str,
    ) -> Notification | None:
        """Stage a waitlist promotion notification in the caller's transaction."""
        allowed = await self._filter_allowed([user_id], SIGNUP_PROMOTED_KIND, "in_app")
        if not allowed:
            return None
        notification = Notification(
            user_id=user_id,
            kind=SIGNUP_PROMOTED_KIND,
            title=item_title[:255],
            message=(
                f"Zwolniło się miejsce na: {item_title} "
                f"({hackathon_name}) - jesteś zapisany."
            ),
            target_url=f"/hackathons/{hackathon_public_id}",
        )
        self.repository.add(notification)
        return notification

    async def notify_schedule_item_added(
        self,
        *,
        user_ids: list[int],
        hackathon_name: str,
        hackathon_public_id: uuid.UUID,
        item_title: str,
    ) -> list[Notification]:
        """Stage schedule notifications in the caller's transaction."""
        user_ids = await self._filter_allowed(user_ids, SCHEDULE_ITEM_ADDED_KIND, "in_app")
        notifications = [
            Notification(
                user_id=user_id,
                kind=SCHEDULE_ITEM_ADDED_KIND,
                title=item_title[:255],
                message=f"Nowy punkt programu w hackathonie {hackathon_name}: {item_title}",
                target_url=f"/hackathons/{hackathon_public_id}",
            )
            for user_id in user_ids
        ]
        self.repository.add_all(notifications)
        return notifications

    async def _allows(self, user_id: int, kind: str, channel: str) -> bool:
        if self.preference_repository is None:
            return True
        allowed = await self.preference_repository.filter_allowed_user_ids(
            [user_id], kind, channel=channel
        )
        return user_id in allowed

    async def _filter_allowed(self, user_ids: list[int], kind: str, channel: str) -> list[int]:
        if self.preference_repository is None or not user_ids:
            return user_ids
        return await self.preference_repository.filter_allowed_user_ids(
            user_ids, kind, channel=channel
        )

    async def notify_juror_invited(
        self,
        *,
        user_id: int,
        hackathon_name: str,
        hackathon_public_id: uuid.UUID,
    ) -> Notification | None:
        """Stage a juror invitation notification in the caller's transaction."""
        if not await self._allows(user_id, JUROR_INVITED_KIND, "in_app"):
            return None
        notification = Notification(
            user_id=user_id,
            kind=JUROR_INVITED_KIND,
            title="Zaproszenie do jury",
            message=(
                f"Zostałeś zaproszony do jury hackathonu {hackathon_name}. "
                "Sprawdź przypisane kategorie."
            ),
            target_url=f"/hackathons/{hackathon_public_id}",
        )
        self.repository.add(notification)
        return notification

    async def list_for_user(
        self,
        user: User,
        *,
        limit: int,
        offset: int,
    ) -> tuple[list[Notification], int]:
        notifications = await self.repository.list_for_user(
            user.id,
            limit=limit,
            offset=offset,
        )
        unread_count = await self.repository.unread_count(user.id)
        return notifications, unread_count

    async def mark_read(self, public_id: uuid.UUID, user: User) -> Notification:
        notification = await self.repository.get_for_user(public_id, user.id)
        if notification is None:
            raise NotificationNotFoundError()

        try:
            notification = await self.repository.mark_read(notification)
            await self.repository.commit()
            return notification
        except Exception:
            await self.repository.rollback()
            raise

    async def mark_all_read(self, user: User) -> int:
        try:
            updated_count = await self.repository.mark_all_read(user.id)
            await self.repository.commit()
            return updated_count
        except Exception:
            await self.repository.rollback()
            raise
