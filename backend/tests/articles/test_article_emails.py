from collections.abc import Callable
from datetime import UTC, datetime, timedelta

from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from src.auth.models import User, UserRole
from src.hackathons.models import Hackathon
from src.main import app
from src.registration.models import Registration, RegistrationStatus

from .test_article_endpoints import create_hackathon, create_user

ForceAuthenticate = Callable[[User | None], None]


class RecordingEmailService:
    def __init__(self) -> None:
        self.article_emails: list[tuple[str, str]] = []

    async def send_article_published(
        self,
        recipient: str,
        hackathon_name: str,
        hackathon_public_id: str,
        article_title: str,
    ) -> None:
        self.article_emails.append((recipient, article_title))


async def create_registration(
    session: AsyncSession,
    hackathon: Hackathon,
    user: User,
) -> None:
    session.add(
        Registration(
            user=user,
            hackathon=hackathon,
            status=RegistrationStatus.ACCEPTED,
        )
    )
    await session.flush()


async def test_publishing_article_sends_emails_to_accepted_participants(
    api_client: AsyncClient,
    session: AsyncSession,
    force_authenticate: ForceAuthenticate,
    monkeypatch,
):
    from src.auth.dependencies import get_email_service

    admin = await create_user(session, "admin@example.com", role=UserRole.ADMIN)
    hackathon = await create_hackathon(session, admin)
    participant = await create_user(session, "participant@example.com")
    await create_registration(session, hackathon, participant)
    await session.commit()

    email_service = RecordingEmailService()
    app.dependency_overrides[get_email_service] = lambda: email_service
    monkeypatch.setenv("EMAIL_NOTIFICATIONS_ENABLED", "true")
    try:
        force_authenticate(admin)
        response = await api_client.post(
            f"/api/hackathons/{hackathon.public_id}/articles",
            json={
                "title": "Otwarcie",
                "content": "Startujemy.",
                "is_published": True,
            },
        )
        assert response.status_code == 201
        assert email_service.article_emails == [
            (participant.email, "Otwarcie"),
        ]
    finally:
        app.dependency_overrides.pop(get_email_service, None)


async def test_emails_skipped_when_channel_disabled(
    api_client: AsyncClient,
    session: AsyncSession,
    force_authenticate: ForceAuthenticate,
    monkeypatch,
):
    from src.auth.dependencies import get_email_service

    admin = await create_user(session, "admin@example.com", role=UserRole.ADMIN)
    hackathon = await create_hackathon(session, admin)
    participant = await create_user(session, "participant@example.com")
    await create_registration(session, hackathon, participant)
    await session.commit()

    email_service = RecordingEmailService()
    app.dependency_overrides[get_email_service] = lambda: email_service
    monkeypatch.setenv("EMAIL_NOTIFICATIONS_ENABLED", "false")
    try:
        force_authenticate(admin)
        response = await api_client.post(
            f"/api/hackathons/{hackathon.public_id}/articles",
            json={
                "title": "Cichy wpis",
                "content": "Bez e-maila.",
                "is_published": True,
            },
        )
        assert response.status_code == 201
        assert email_service.article_emails == []
    finally:
        app.dependency_overrides.pop(get_email_service, None)
