from datetime import UTC, datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from src.attendance.models import CheckIn
from src.competition.models import CompetitionCategory, CompetitionEntry, CompetitionVote
from src.hackathon_tasks.models import HackathonTask, TaskSubmission
from src.registration.models import Registration, RegistrationStatus
from src.resources.models import Resource, ResourceItem
from src.teams.models import Team


class StatsRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def registration_status_counts(self, hackathon_id: int) -> dict[str, int]:
        result = await self.session.execute(
            select(Registration.status, func.count(Registration.id)).where(
                Registration.hackathon_id == hackathon_id
            ).group_by(Registration.status)
        )
        counts = {status.value: 0 for status in RegistrationStatus}
        for status, count in result.all():
            counts[status.value] = count
        return counts

    async def registration_daily_counts(
        self, hackathon_id: int
    ) -> list[dict[str, object]]:
        today = datetime.now(UTC).date()
        window_start = today - timedelta(days=14)
        window_end = today + timedelta(days=14)
        result = await self.session.execute(
            select(
                func.date(Registration.status_changed_at),
                func.count(Registration.id),
            ).where(
                Registration.hackathon_id == hackathon_id,
                func.date(Registration.status_changed_at) >= window_start,
                func.date(Registration.status_changed_at) <= window_end,
            ).group_by(func.date(Registration.status_changed_at))
        )
        return [
            {"date": day.isoformat(), "count": count}
            for day, count in result.all()
        ]

    async def attendance_counts(self, hackathon_id: int) -> tuple[int, int]:
        accepted = await self.session.scalar(
            select(func.count(Registration.id)).where(
                Registration.hackathon_id == hackathon_id,
                Registration.status == RegistrationStatus.ACCEPTED,
            )
        )
        checked_in = await self.session.scalar(
            select(func.count(CheckIn.id))
            .select_from(CheckIn)
            .join(CheckIn.registration)
            .where(
                Registration.hackathon_id == hackathon_id,
                Registration.status == RegistrationStatus.ACCEPTED,
            )
        )
        return int(checked_in or 0), int(accepted or 0)

    async def team_member_counts(self, hackathon_id: int) -> list[int]:
        result = await self.session.execute(
            select(
                Team.id,
                func.count(Registration.id),
            )
            .outerjoin(
                Registration,
                (Registration.team_id == Team.id)
                & (Registration.status == RegistrationStatus.ACCEPTED),
            )
            .where(Team.hackathon_id == hackathon_id)
            .group_by(Team.id)
        )
        return [count for _, count in result.all()]

    async def competition_category_stats(
        self, hackathon_id: int
    ) -> list[dict[str, object]]:
        entries = (
            select(
                CompetitionEntry.category_id,
                func.count(CompetitionEntry.id).label("entries"),
                func.count(CompetitionEntry.score).label("evaluated"),
                func.avg(CompetitionEntry.score).label("avg_score"),
            )
            .join(CompetitionCategory, CompetitionEntry.category_id == CompetitionCategory.id)
            .where(CompetitionCategory.hackathon_id == hackathon_id)
            .group_by(CompetitionEntry.category_id)
            .subquery()
        )
        votes = (
            select(
                CompetitionVote.category_id,
                func.count(CompetitionVote.id).label("votes"),
            )
            .join(CompetitionCategory, CompetitionVote.category_id == CompetitionCategory.id)
            .where(CompetitionCategory.hackathon_id == hackathon_id)
            .group_by(CompetitionVote.category_id)
            .subquery()
        )
        result = await self.session.execute(
            select(
                CompetitionCategory.public_id,
                CompetitionCategory.name,
                entries.c.entries,
                entries.c.evaluated,
                entries.c.avg_score,
                votes.c.votes,
            )
            .outerjoin(entries, entries.c.category_id == CompetitionCategory.id)
            .outerjoin(votes, votes.c.category_id == CompetitionCategory.id)
            .where(CompetitionCategory.hackathon_id == hackathon_id)
        )
        return [
            {
                "public_id": str(public_id),
                "name": name,
                "entries": entry_count or 0,
                "evaluated": evaluated_count or 0,
                "average_score": float(avg) if avg is not None else None,
                "votes": vote_count or 0,
            }
            for public_id, name, entry_count, evaluated_count, avg, vote_count in result.all()
        ]

    async def task_stats(self, hackathon_id: int) -> list[dict[str, object]]:
        submissions = (
            select(
                TaskSubmission.task_id,
                func.count(TaskSubmission.id).label("submissions"),
                func.count(TaskSubmission.score).label("evaluated"),
            )
            .join(HackathonTask, TaskSubmission.task_id == HackathonTask.id)
            .where(HackathonTask.hackathon_id == hackathon_id)
            .group_by(TaskSubmission.task_id)
            .subquery()
        )
        result = await self.session.execute(
            select(
                HackathonTask.public_id,
                HackathonTask.title,
                submissions.c.submissions,
                submissions.c.evaluated,
            )
            .outerjoin(submissions, submissions.c.task_id == HackathonTask.id)
            .where(HackathonTask.hackathon_id == hackathon_id)
        )
        return [
            {
                "public_id": str(public_id),
                "title": title,
                "submissions": submission_count or 0,
                "evaluated": evaluated_count or 0,
            }
            for public_id, title, submission_count, evaluated_count in result.all()
        ]

    async def resource_item_counts(self, hackathon_id: int) -> tuple[int, int]:
        total = await self.session.scalar(
            select(func.count(ResourceItem.id))
            .select_from(ResourceItem)
            .join(ResourceItem.resource)
            .where(
                Resource.hackathon_id == hackathon_id,
                ResourceItem.is_revoked.is_(False),
            )
        )
        assigned = await self.session.scalar(
            select(func.count(ResourceItem.id))
            .select_from(ResourceItem)
            .join(ResourceItem.resource)
            .where(
                Resource.hackathon_id == hackathon_id,
                ResourceItem.is_revoked.is_(False),
                ResourceItem.is_assigned.is_(True),
            )
        )
        return int(total or 0), int(assigned or 0)
