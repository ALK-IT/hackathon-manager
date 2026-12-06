import uuid

from src.auth.models import User
from src.notifications.exceptions import NotificationNotFoundError
from src.notifications.models import Notification
from src.notifications.repository import NotificationRepository

STATUS_CHANGED_KIND = "registration_status_changed"
ARTICLE_PUBLISHED_KIND = "article_published"
TEAM_CHANGED_KIND = "team_changed"
SCHEDULE_ITEM_ADDED_KIND = "schedule_item_added"


class NotificationService:
    def __init__(self, repository: NotificationRepository):
        self.repository = repository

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

    async def notify_schedule_item_added(
        self,
        *,
        user_ids: list[int],
        hackathon_name: str,
        hackathon_public_id: uuid.UUID,
        item_title: str,
    ) -> list[Notification]:
        """Stage schedule notifications in the caller's transaction."""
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
