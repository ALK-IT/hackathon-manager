import logging
import uuid
from datetime import UTC, datetime

from sqlalchemy.exc import SQLAlchemyError

from src.articles.exceptions import ArticleNotFoundError, ArticlePermissionDeniedError
from src.articles.models import Article
from src.articles.repository import ArticleRepository
from src.articles.schemas import ArticleCreate, ArticleUpdate
from src.auth.email import EmailDeliveryError, EmailService
from src.auth.models import User
from src.hackathons.access import can_manage_hackathon
from src.hackathons.exceptions import HackathonNotFoundError
from src.hackathons.models import Hackathon
from src.hackathons.repository import HackathonRepository
from src.notifications.email_channel import get_email_notifications_enabled
from src.notifications.preferences_repository import (
    NotificationPreferenceRepository,
)
from src.notifications.service import NotificationService
from src.registration.exceptions import RegistrationNotAcceptedError
from src.registration.models import RegistrationStatus
from src.registration.repository import RegistrationRepository

logger = logging.getLogger(__name__)

ARTICLE_PUBLISHED_KIND = "article_published"


class ArticleService:
    def __init__(
        self,
        repository: ArticleRepository,
        hackathon_repository: HackathonRepository,
        registration_repository: RegistrationRepository,
        notification_service: NotificationService,
        email_service: EmailService,
        preference_repository: NotificationPreferenceRepository | None = None,
    ) -> None:
        self.repository = repository
        self.hackathon_repository = hackathon_repository
        self.registration_repository = registration_repository
        self.notification_service = notification_service
        self.email_service = email_service
        self.preference_repository = preference_repository

    async def list_articles(
        self,
        hackathon_public_id: uuid.UUID,
        current_user: User | None,
    ) -> list[Article]:
        hackathon = await self._get_hackathon(hackathon_public_id)
        if current_user is not None and can_manage_hackathon(hackathon, current_user):
            return await self.repository.list_by_hackathon_id(hackathon.id)
        if current_user is not None:
            await self._require_accepted_registration(hackathon_public_id, current_user)
        return await self.repository.list_by_hackathon_id(hackathon.id, published_only=True)

    async def get_article(
        self,
        hackathon_public_id: uuid.UUID,
        article_public_id: uuid.UUID,
        current_user: User | None,
    ) -> Article:
        hackathon = await self._get_hackathon(hackathon_public_id)
        published_only = current_user is None or not can_manage_hackathon(hackathon, current_user)
        if published_only and current_user is not None:
            await self._require_accepted_registration(hackathon_public_id, current_user)
        article = await self.repository.get_by_public_id_and_hackathon(
            article_public_id,
            hackathon_public_id,
            published_only=published_only,
        )
        if article is None:
            raise ArticleNotFoundError()
        return article

    async def create_article(
        self,
        hackathon_public_id: uuid.UUID,
        data: ArticleCreate,
        current_user: User,
    ) -> Article:
        hackathon = await self._get_managed_hackathon(hackathon_public_id, current_user)
        is_published = data.is_published or data.is_announcement
        published_at = datetime.now(UTC) if is_published else None
        article = Article(
            hackathon_id=hackathon.id,
            author=current_user,
            title=data.title,
            content=data.content,
            title_i18n={"pl": data.title, "en": data.title_en or data.title},
            content_i18n={"pl": data.content, "en": data.content_en or data.content},
            is_published=is_published,
            is_announcement=data.is_announcement,
            published_at=published_at,
        )
        try:
            await self.repository.add(article)
            if article.is_published:
                await self._notify_accepted_participants(hackathon, article)
            await self.repository.commit()
        except SQLAlchemyError:
            await self.repository.rollback()
            raise
        if article.is_published:
            await self._send_publication_emails(hackathon, article.title)
        return article

    async def update_article(
        self,
        hackathon_public_id: uuid.UUID,
        article_public_id: uuid.UUID,
        data: ArticleUpdate,
        current_user: User,
    ) -> Article:
        hackathon = await self._get_managed_hackathon(hackathon_public_id, current_user)
        article = await self.repository.get_by_public_id_and_hackathon(
            article_public_id,
            hackathon_public_id,
        )
        if article is None:
            raise ArticleNotFoundError()

        updates = data.model_dump(exclude_unset=True)
        newly_published = (
            data.is_published is True or data.is_announcement is True
        ) and not article.is_published
        updates.pop("title_en", None)
        updates.pop("content_en", None)
        for field, value in updates.items():
            setattr(article, field, value)
        title_en = updates.get("title")
        content_en = updates.get("content")
        if "title_en" in data.model_fields_set:
            article.title_i18n = {
                "pl": article.title,
                "en": data.title_en or article.title,
            }
        elif title_en is not None:
            article.title_i18n = {**article.title_i18n, "pl": article.title}
        if "content_en" in data.model_fields_set:
            article.content_i18n = {
                "pl": article.content,
                "en": data.content_en or article.content,
            }
        elif content_en is not None:
            article.content_i18n = {**article.content_i18n, "pl": article.content}
        if newly_published:
            article.published_at = datetime.now(UTC)
        try:
            if newly_published:
                await self._notify_accepted_participants(hackathon, article)
            await self.repository.commit()
            await self.repository.refresh_updated_at(article)
        except SQLAlchemyError:
            await self.repository.rollback()
            raise
        if newly_published:
            await self._send_publication_emails(hackathon, article.title)
        return article

    async def delete_article(
        self,
        hackathon_public_id: uuid.UUID,
        article_public_id: uuid.UUID,
        current_user: User,
    ) -> None:
        await self._get_managed_hackathon(hackathon_public_id, current_user)
        article = await self.repository.get_by_public_id_and_hackathon(
            article_public_id,
            hackathon_public_id,
        )
        if article is None:
            raise ArticleNotFoundError()
        article.is_deleted = True
        article.deleted_at = datetime.now(UTC)
        try:
            await self.repository.commit()
        except SQLAlchemyError:
            await self.repository.rollback()
            raise

    async def _notify_accepted_participants(
        self,
        hackathon: Hackathon,
        article: Article,
    ) -> None:
        user_ids = await self.repository.list_accepted_participant_user_ids(hackathon.id)
        if not user_ids:
            return
        await self.notification_service.notify_article_published(
            user_ids=user_ids,
            hackathon_name=hackathon.name,
            hackathon_public_id=hackathon.public_id,
            article_public_id=article.public_id,
            article_title=article.title,
        )

    async def _send_publication_emails(
        self,
        hackathon: Hackathon,
        article_title: str,
    ) -> None:
        if not get_email_notifications_enabled():
            return
        recipients = await self.repository.list_accepted_participant_recipients(hackathon.id)
        if self.preference_repository is not None:
            allowed_ids = await self.preference_repository.filter_allowed_user_ids(
                [user_id for user_id, _ in recipients],
                "article_published",
                channel="email",
            )
            recipients = [pair for pair in recipients if pair[0] in allowed_ids]
        for _recipient_user_id, recipient in recipients:
            try:
                await self.email_service.send_article_published(
                    recipient,
                    hackathon.name,
                    str(hackathon.public_id),
                    article_title,
                )
            except EmailDeliveryError:
                logger.warning(
                    "Article publication email delivery failed",
                    extra={"hackathon_public_id": str(hackathon.public_id)},
                    exc_info=True,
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
            raise ArticlePermissionDeniedError()
        return hackathon

    async def _require_accepted_registration(
        self,
        hackathon_public_id: uuid.UUID,
        current_user: User,
    ) -> None:
        registration = await self.registration_repository.get_by_hackathon_and_user(
            hackathon_public_id,
            current_user.public_id,
        )
        if registration is None or registration.status is not RegistrationStatus.ACCEPTED:
            raise RegistrationNotAcceptedError()
