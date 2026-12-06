from typing import Annotated

from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession

from src.competition.repository import CompetitionRepository
from src.database import get_session
from src.hackathons.repository import HackathonRepository
from src.jury.repository import JuryRepository
from src.jury.service import JuryService
from src.notifications.preferences_repository import (
    NotificationPreferenceRepository,
)
from src.notifications.repository import NotificationRepository
from src.notifications.service import NotificationService


def get_jury_service(
    session: Annotated[AsyncSession, Depends(get_session)],
) -> JuryService:
    return JuryService(
        JuryRepository(session),
        HackathonRepository(session),
        CompetitionRepository(session),
        NotificationService(
            NotificationRepository(session),
            NotificationPreferenceRepository(session),
        ),
    )
