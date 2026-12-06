import uuid
from collections.abc import Callable
from datetime import UTC, datetime, timedelta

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
    now = datetime.now(UTC)
    start_date = now - timedelta(hours=1)
    hackathon = Hackathon(
        organizer=organizer,
        co_organizers=[],
        name="Schedule Test Hackathon",
        description="Hackathon with agenda.",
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


def schedule_payload(hackathon: Hackathon, *, title: str = "Otwarcie") -> dict:
    starts_at = hackathon.start_date + timedelta(minutes=30)
    return {
        "title": title,
        "description": "Punkt programu.",
        "starts_at": starts_at.isoformat(),
        "ends_at": (starts_at + timedelta(hours=1)).isoformat(),
        "location": "Aula",
        "kind": "talk",
    }


def test_schedule_routes_are_registered():
    paths = set(app.openapi()["paths"])
    assert {
        "/api/hackathons/{hackathon_public_id}/schedule",
        "/api/hackathons/{hackathon_public_id}/schedule/{item_public_id}",
    }.issubset(paths)


async def test_manager_creates_updates_and_deletes_schedule_items(
    api_client: AsyncClient,
    session: AsyncSession,
    force_authenticate: ForceAuthenticate,
):
    admin = await create_user(session, "admin@example.com", role=UserRole.ADMIN)
    hackathon = await create_hackathon(session, admin)
    participant = await create_user(session, "participant@example.com")
    session.add(
        Registration(
            user=participant,
            hackathon=hackathon,
            status=RegistrationStatus.ACCEPTED,
        )
    )
    await session.commit()
    force_authenticate(admin)

    created = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/schedule",
        json=schedule_payload(hackathon),
    )
    assert created.status_code == 201
    item = created.json()
    assert item["kind"] == "talk"
    assert item["location"] == "Aula"

    notifications = list(
        await session.scalars(
            select(Notification).where(
                Notification.user_id == participant.id,
                Notification.kind == "schedule_item_added",
            )
        )
    )
    assert len(notifications) == 1
    assert notifications[0].title == "Otwarcie"

    updated = await api_client.patch(
        f"/api/hackathons/{hackathon.public_id}/schedule/{item['public_id']}",
        json={"title": "Otwarcie oficjalne", "kind": "checkpoint"},
    )
    assert updated.status_code == 200
    assert updated.json()["title"] == "Otwarcie oficjalne"
    assert updated.json()["kind"] == "checkpoint"

    deleted = await api_client.delete(
        f"/api/hackathons/{hackathon.public_id}/schedule/{item['public_id']}"
    )
    assert deleted.status_code == 204

    listing = await api_client.get(f"/api/hackathons/{hackathon.public_id}/schedule")
    assert listing.json() == []


async def test_schedule_item_must_fall_within_hackathon_window(
    api_client: AsyncClient,
    session: AsyncSession,
    force_authenticate: ForceAuthenticate,
):
    admin = await create_user(session, "admin@example.com", role=UserRole.ADMIN)
    hackathon = await create_hackathon(session, admin)
    await session.commit()
    force_authenticate(admin)

    payload = schedule_payload(hackathon)
    payload["starts_at"] = (hackathon.end_date + timedelta(hours=1)).isoformat()
    payload["ends_at"] = (hackathon.end_date + timedelta(hours=2)).isoformat()
    response = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/schedule",
        json=payload,
    )
    assert response.status_code == 422
    assert response.json()["error_code"] == "INVALID_SCHEDULE_ITEM"


async def test_participant_sees_schedule_but_cannot_edit(
    api_client: AsyncClient,
    session: AsyncSession,
    force_authenticate: ForceAuthenticate,
):
    admin = await create_user(session, "admin@example.com", role=UserRole.ADMIN)
    hackathon = await create_hackathon(session, admin)
    participant = await create_user(session, "participant@example.com")
    await session.commit()
    force_authenticate(admin)
    created = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/schedule",
        json=schedule_payload(hackathon),
    )
    item_id = created.json()["public_id"]

    force_authenticate(participant)
    listing = await api_client.get(f"/api/hackathons/{hackathon.public_id}/schedule")
    assert listing.status_code == 200
    assert listing.json()[0]["title"] == "Otwarcie"

    forbidden = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/schedule",
        json=schedule_payload(hackathon, title="Prywatny"),
    )
    assert forbidden.status_code == 403
    assert forbidden.json()["error_code"] == "SCHEDULE_PERMISSION_DENIED"

    delete_forbidden = await api_client.delete(
        f"/api/hackathons/{hackathon.public_id}/schedule/{item_id}"
    )
    assert delete_forbidden.status_code == 403
