import uuid
from typing import Annotated

from fastapi import APIRouter, Depends

from src.auth.dependencies import get_current_user
from src.auth.models import User
from src.stats.dependencies import get_stats_service
from src.stats.schemas import HackathonStatsResponse
from src.stats.service import StatsService

router = APIRouter(prefix="/api/hackathons", tags=["stats"])


@router.get(
    "/{hackathon_public_id}/stats",
    response_model=HackathonStatsResponse,
)
async def get_hackathon_stats(
    hackathon_public_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[StatsService, Depends(get_stats_service)],
) -> HackathonStatsResponse:
    return await service.get_stats(hackathon_public_id, current_user)
