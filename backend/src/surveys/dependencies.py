from typing import Annotated

from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession

from src.database import get_session
from src.hackathons.repository import HackathonRepository
from src.surveys.repository import SurveyRepository
from src.surveys.service import SurveyService


def get_survey_service(
    session: Annotated[AsyncSession, Depends(get_session)],
) -> SurveyService:
    return SurveyService(
        SurveyRepository(session),
        HackathonRepository(session),
    )
