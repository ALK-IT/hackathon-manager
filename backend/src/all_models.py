from src.articles.models import Article
from src.attendance.models import CheckIn, CheckInSession
from src.auth.models import User
from src.competition.models import (
    CompetitionCategory,
    CompetitionEntry,
    CompetitionVote,
)
from src.hackathon_tasks.models import HackathonTask, TaskSubmission
from src.jury.models import HackathonJuror, JurorAssignment
from src.hackathons.models import Hackathon
from src.notifications.models import Notification
from src.notifications.preferences_models import NotificationPreference
from src.registration.models import (
    Registration,
    RegistrationAnswer,
    RegistrationQuestion,
)
from src.resources.models import Resource, ResourceAssignment, ResourceAuditLog, ResourceItem
from src.schedule.models import ScheduleItem, ScheduleSignup
from src.teams.models import Team

__all__ = [
    "Article",
    "CheckIn",
    "CheckInSession",
    "CompetitionCategory",
    "CompetitionEntry",
    "CompetitionVote",
    "Hackathon",
    "HackathonJuror",
    "HackathonTask",
    "Notification",
    "NotificationPreference",
    "Registration",
    "RegistrationAnswer",
    "RegistrationQuestion",
    "Resource",
    "ResourceAssignment",
    "ResourceAuditLog",
    "ResourceItem",
    "ScheduleItem",
    "ScheduleSignup",
    "TaskSubmission",
    "JurorAssignment",
    "Team",
    "User",
]
