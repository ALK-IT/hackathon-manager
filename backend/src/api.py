from fastapi import APIRouter

from src.articles.router import router as articles_router
from src.attendance.router import router as attendance_router
from src.auth.router import router as auth_router
from src.certificates.router import router as certificates_router
from src.competition.router import router as competition_router
from src.hackathon_tasks.router import router as tasks_router
from src.hackathons.router import router as hackathons_router
from src.jury.router import router as jury_router
from src.notifications.preferences_router import preferences_router
from src.notifications.router import router as notifications_router
from src.registration.router import router as registration_router
from src.resources.router import router as resources_router
from src.schedule.router import router as schedule_router
from src.stats.router import router as stats_router
from src.surveys.router import router as surveys_router
from src.system.router import router as system_router
from src.teams.router import router as teams_router

api_router = APIRouter()
api_router.include_router(system_router)
api_router.include_router(auth_router)
api_router.include_router(hackathons_router)
api_router.include_router(notifications_router)
api_router.include_router(preferences_router)
api_router.include_router(tasks_router)
api_router.include_router(registration_router)
api_router.include_router(teams_router)
api_router.include_router(resources_router)
api_router.include_router(attendance_router)
api_router.include_router(articles_router)
api_router.include_router(certificates_router)
api_router.include_router(schedule_router)
api_router.include_router(surveys_router)
api_router.include_router(jury_router)
api_router.include_router(competition_router)
api_router.include_router(stats_router)
