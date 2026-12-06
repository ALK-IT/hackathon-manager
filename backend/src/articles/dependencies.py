from typing import Annotated

from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession

from src.articles.repository import ArticleRepository
from src.articles.service import ArticleService
from src.auth.dependencies import get_email_service
from src.auth.email import EmailService
from src.database import get_session
from src.hackathons.repository import HackathonRepository
from src.notifications.preferences_repository import (
    NotificationPreferenceRepository,
)
from src.notifications.repository import NotificationRepository
from src.notifications.service import NotificationService
from src.registration.repository import RegistrationRepository


def get_article_service(
    session: Annotated[AsyncSession, Depends(get_session)],
    email_service: Annotated[EmailService, Depends(get_email_service)],
) -> ArticleService:
    return ArticleService(
        ArticleRepository(session),
        HackathonRepository(session),
        RegistrationRepository(session),
        NotificationService(
            NotificationRepository(session),
            NotificationPreferenceRepository(session),
        ),
        email_service,
        NotificationPreferenceRepository(session),
    )
