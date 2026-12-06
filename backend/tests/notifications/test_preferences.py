import uuid
from collections.abc import Callable

from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from src.auth.models import User, UserRole
from src.hackathons.models import Hackathon
from src.main import app
from src.notifications.models import Notification
from src.registration.models import Registration, RegistrationStatus



ForceAuthenticate = Callable[[User | None], None]

async def create_user(
    session: AsyncSession,
    email: str,
    *,
    role: UserRole = UserRole.USER,
) -> User:
    user = User(
        name=email.split("@", maxsplit=1)[0].title(),
        email=f"{uuid.uuid4()}-{email}",
        password_hash="test-password-hash",
        role=role,
    )
    session.add(user)
    await session.flush()
    return user


async def create_hackathon(session: AsyncSession, organizer: User) -> Hackathon:
    from datetime import UTC, datetime, timedelta

    now = datetime.now(UTC)
    start_date = now - timedelta(hours=1)
    hackathon = Hackathon(
        organizer=organizer,
        co_organizers=[],
        name="Preferences Test Hackathon",
        description="Hackathon for preferences.",
        start_date=start_date,
        end_date=now + timedelta(days=1),
        registration_opens_at=start_date - timedelta(days=2),
        registration_deadline=start_date - timedelta(days=1),
        registration_open=False,
        capacity=50,
        max_team_size=4,
        teams_enabled=True,
    )
    session.add(hackathon)
    await session.flush()
    return hackathon




def test_preference_routes_are_registered():
    paths = set(app.openapi()["paths"])
    assert "/api/me/notification-preferences" in paths


async def test_defaults_list_and_update_preferences(
    api_client: AsyncClient,
    session: AsyncSession,
    force_authenticate: ForceAuthenticate,
):
    user = await create_user(session, "user@example.com")
    await session.commit()
    force_authenticate(user)

    default_response = await api_client.get("/api/me/notification-preferences")
    assert default_response.status_code == 200
    defaults = {item["kind"]: item for item in default_response.json()["items"]}
    assert defaults["registration_status_changed"] == {
        "kind": "registration_status_changed",
        "in_app": True,
        "email": True,
    }
    assert defaults["team_changed"]["email"] is False

    update_response = await api_client.patch(
        "/api/me/notification-preferences",
        json={
            "preferences": [
                {"kind": "article_published", "in_app": False, "email": False},
                {"kind": "team_changed", "in_app": True, "email": True},
            ]
        },
    )
    assert update_response.status_code == 200
    updated = {item["kind"]: item for item in update_response.json()["items"]}
    assert updated["article_published"]["in_app"] is False
    assert updated["team_changed"]["email"] is True
    assert updated["schedule_item_added"]["in_app"] is True

    duplicate = await api_client.patch(
        "/api/me/notification-preferences",
        json={
            "preferences": [
                {"kind": "team_changed", "in_app": True, "email": True},
                {"kind": "team_changed", "in_app": False, "email": False},
            ]
        },
    )
    assert duplicate.status_code == 422

    unknown_kind = await api_client.patch(
        "/api/me/notification-preferences",
        json={"preferences": [{"kind": "nonsense", "in_app": True, "email": True}]},
    )
    assert unknown_kind.status_code == 422


async def test_disabled_in_app_preference_suppresses_article_notifications(
    api_client: AsyncClient,
    session: AsyncSession,
    force_authenticate: ForceAuthenticate,
):
    admin = await create_user(session, "admin@example.com", role=UserRole.ADMIN)
    participant = await create_user(session, "participant@example.com")
    hackathon = await create_hackathon(session, admin)
    session.add(
        Registration(
            user=participant,
            hackathon=hackathon,
            status=RegistrationStatus.ACCEPTED,
        )
    )
    await session.commit()

    force_authenticate(participant)
    update = await api_client.patch(
        "/api/me/notification-preferences",
        json={
            "preferences": [
                {"kind": "article_published", "in_app": False, "email": True},
            ]
        },
    )
    assert update.status_code == 200

    force_authenticate(admin)
    created = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/articles",
        json={"title": "Cichy wpis", "content": "Bez powiadomienia.", "is_published": True},
    )
    assert created.status_code == 201

    notifications = list(
        await session.scalars(
            select(Notification).where(
                Notification.user_id == participant.id,
                Notification.kind == "article_published",
            )
        )
    )
    assert notifications == []
