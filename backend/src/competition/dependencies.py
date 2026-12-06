from typing import Annotated

from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession

from src.auth.dependencies import get_email_service
from src.auth.email import EmailService
from src.competition.repository import CompetitionRepository
from src.competition.service import CompetitionService
from src.database import get_session
from src.hackathons.repository import HackathonRepository
from src.jury.repository import JuryRepository
from src.notifications.preferences_repository import (
    NotificationPreferenceRepository,
)
from src.registration.repository import RegistrationRepository
from src.teams.repository import TeamRepository


def get_competition_service(
    session: Annotated[AsyncSession, Depends(get_session)],
    email_service: Annotated[EmailService, Depends(get_email_service)],
) -> CompetitionService:
    return CompetitionService(
        CompetitionRepository(session),
        HackathonRepository(session),
        RegistrationRepository(session),
        TeamRepository(session),
        email_service,
        NotificationPreferenceRepository(session),
        JuryRepository(session),
    )
