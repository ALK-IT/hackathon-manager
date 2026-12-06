from typing import Annotated

from fastapi import Depends
from redis.asyncio import Redis
from sqlalchemy.ext.asyncio import AsyncSession

from src.cache import get_cache
from src.database import get_session
from src.hackathons.repository import HackathonRepository
from src.stats.repository import StatsRepository
from src.stats.service import StatsService


def get_stats_service(
    session: Annotated[AsyncSession, Depends(get_session)],
    cache: Annotated[Redis, Depends(get_cache)],
) -> StatsService:
    return StatsService(
        StatsRepository(session),
        HackathonRepository(session),
        cache,
    )
