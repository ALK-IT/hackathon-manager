from pydantic import BaseModel


class RegistrationStats(BaseModel):
    total: int = 0
    pending: int = 0
    accepted: int = 0
    rejected: int = 0
    withdrawn: int = 0
    daily: list[dict[str, object]] = []


class AttendanceStats(BaseModel):
    checked_in: int = 0
    accepted: int = 0
    checked_in_percentage: float = 0.0


class TeamStats(BaseModel):
    total: int = 0
    full: int = 0
    with_free_seats: int = 0
    average_size: float = 0.0


class CompetitionCategoryStats(BaseModel):
    public_id: str
    name: str
    entries: int = 0
    evaluated: int = 0
    average_score: float | None = None
    votes: int = 0


class TaskStats(BaseModel):
    public_id: str
    title: str
    submissions: int = 0
    evaluated: int = 0


class ResourceStats(BaseModel):
    items_total: int = 0
    items_assigned: int = 0
    items_available: int = 0


class HackathonStatsResponse(BaseModel):
    registrations: RegistrationStats
    attendance: AttendanceStats
    teams: TeamStats
    competition_categories: list[CompetitionCategoryStats]
    tasks: list[TaskStats]
    resources: ResourceStats
