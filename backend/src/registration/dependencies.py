from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession

from src.auth.dependencies import get_email_service
from src.auth.email import EmailService
from src.database import get_session
from src.hackathon_tasks.repository import TaskRepository
from src.hackathons.repository import HackathonRepository
from src.notifications.preferences_repository import (
    NotificationPreferenceRepository,
)
from src.notifications.repository import NotificationRepository
from src.notifications.service import NotificationService
from src.registration.repository import RegistrationQuestionRepository, RegistrationRepository
from src.registration.service import RegistrationQuestionService, RegistrationService
from src.registration.status_notifications import RegistrationStatusChangedHandler
from src.teams.repository import TeamRepository
from src.teams.service import TeamService


def get_registration_question_service(
    session: AsyncSession = Depends(get_session),
) -> RegistrationQuestionService:
    return RegistrationQuestionService(
        RegistrationQuestionRepository(session),
        HackathonRepository(session),
    )


def get_registration_service(
    session: AsyncSession = Depends(get_session),
    email_service: EmailService = Depends(get_email_service),
) -> RegistrationService:
    return RegistrationService(
        RegistrationRepository(session),
        RegistrationQuestionRepository(session),
        HackathonRepository(session),
        TeamService(TeamRepository(session), HackathonRepository(session)),
        TaskRepository(session),
        RegistrationStatusChangedHandler(
            NotificationService(
                NotificationRepository(session),
                NotificationPreferenceRepository(session),
            ),
            email_service,
        ),
    )
