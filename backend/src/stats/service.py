import uuid

from redis.asyncio import Redis

from src.auth.models import User
from src.hackathons.access import can_manage_hackathon
from src.hackathons.exceptions import HackathonNotFoundError
from src.hackathons.models import Hackathon
from src.hackathons.repository import HackathonRepository
from src.stats.exceptions import StatsPermissionDeniedError
from src.stats.repository import StatsRepository
from src.stats.schemas import (
    AttendanceStats,
    CompetitionCategoryStats,
    HackathonStatsResponse,
    RegistrationStats,
    ResourceStats,
    TaskStats,
    TeamStats,
)

STATS_CACHE_TTL_SECONDS = 60


class StatsService:
    def __init__(
        self,
        repository: StatsRepository,
        hackathon_repository: HackathonRepository,
        cache: Redis,
    ) -> None:
        self.repository = repository
        self.hackathon_repository = hackathon_repository
        self.cache = cache

    async def get_stats(
        self,
        hackathon_public_id: uuid.UUID,
        current_user: User,
    ) -> HackathonStatsResponse:
        hackathon = await self._get_managed_hackathon(
            hackathon_public_id,
            current_user,
        )
        cache_key = f"stats:{hackathon.public_id}"
        cached = await self.cache.get(cache_key)
        if cached is not None:
            return HackathonStatsResponse.model_validate_json(cached)
        stats = await self._build_stats(hackathon)
        await self.cache.set(cache_key, stats.model_dump_json(), ex=STATS_CACHE_TTL_SECONDS)
        return stats

    async def _build_stats(self, hackathon: Hackathon) -> HackathonStatsResponse:
        registration_counts = await self.repository.registration_status_counts(
            hackathon.id
        )
        daily = await self.repository.registration_daily_counts(hackathon.id)
        checked_in, accepted = await self.repository.attendance_counts(hackathon.id)
        team_sizes = await self.repository.team_member_counts(hackathon.id)
        category_rows = await self.repository.competition_category_stats(hackathon.id)
        task_rows = await self.repository.task_stats(hackathon.id)
        items_total, items_assigned = await self.repository.resource_item_counts(
            hackathon.id
        )
        average_size = sum(team_sizes) / len(team_sizes) if team_sizes else 0.0
        return HackathonStatsResponse(
            registrations=RegistrationStats(
                total=sum(registration_counts.values()),
                pending=registration_counts.get("pending", 0),
                accepted=registration_counts.get("accepted", 0),
                rejected=registration_counts.get("rejected", 0),
                withdrawn=registration_counts.get("withdrawn", 0),
                daily=daily,
            ),
            attendance=AttendanceStats(
                checked_in=checked_in,
                accepted=accepted,
                checked_in_percentage=(
                    round(checked_in / accepted * 100, 1) if accepted else 0.0
                ),
            ),
            teams=TeamStats(
                total=len(team_sizes),
                full=sum(1 for size in team_sizes if size >= hackathon.max_team_size),
                with_free_seats=sum(
                    1 for size in team_sizes if size < hackathon.max_team_size
                ),
                average_size=round(average_size, 2),
            ),
            competition_categories=[
                CompetitionCategoryStats(**row) for row in category_rows
            ],
            tasks=[TaskStats(**row) for row in task_rows],
            resources=ResourceStats(
                items_total=items_total,
                items_assigned=items_assigned,
                items_available=items_total - items_assigned,
            ),
        )

    async def _get_managed_hackathon(
        self,
        public_id: uuid.UUID,
        current_user: User,
    ) -> Hackathon:
        hackathon = await self.hackathon_repository.get_active_by_public_id(public_id)
        if hackathon is None:
            raise HackathonNotFoundError()
        if not can_manage_hackathon(hackathon, current_user):
            raise StatsPermissionDeniedError()
        return hackathon


__all__ = ["StatsService"]
