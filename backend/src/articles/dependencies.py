from typing import Annotated

from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession

from src.articles.repository import ArticleRepository
from src.articles.service import ArticleService
from src.database import get_session
from src.hackathons.repository import HackathonRepository
from src.notifications.repository import NotificationRepository
from src.notifications.service import NotificationService
from src.registration.repository import RegistrationRepository


def get_article_service(
    session: Annotated[AsyncSession, Depends(get_session)],
) -> ArticleService:
    return ArticleService(
        ArticleRepository(session),
        HackathonRepository(session),
        RegistrationRepository(session),
        NotificationService(NotificationRepository(session)),
    )
