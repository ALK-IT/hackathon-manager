from typing import Annotated

from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession

from src.competition.repository import CompetitionRepository
from src.competition.service import CompetitionService
from src.database import get_session
from src.hackathons.repository import HackathonRepository
from src.registration.repository import RegistrationRepository
from src.teams.repository import TeamRepository


def get_competition_service(
    session: Annotated[AsyncSession, Depends(get_session)],
) -> CompetitionService:
    return CompetitionService(
        CompetitionRepository(session),
        HackathonRepository(session),
        RegistrationRepository(session),
        TeamRepository(session),
    )
