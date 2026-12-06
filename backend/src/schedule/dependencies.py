from typing import Annotated

from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession

from src.database import get_session
from src.hackathons.repository import HackathonRepository
from src.notifications.preferences_repository import (
    NotificationPreferenceRepository,
)
from src.notifications.repository import NotificationRepository
from src.notifications.service import NotificationService
from src.schedule.repository import ScheduleRepository
from src.schedule.service import ScheduleService


def get_schedule_service(
    session: Annotated[AsyncSession, Depends(get_session)],
) -> ScheduleService:
    return ScheduleService(
        ScheduleRepository(session),
        HackathonRepository(session),
        NotificationService(
            NotificationRepository(session),
            NotificationPreferenceRepository(session),
        ),
    )
