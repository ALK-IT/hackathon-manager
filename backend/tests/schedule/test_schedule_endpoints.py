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
        json={
            "title": "Otwarcie oficjalne",
            "title_en": "Otwarcie oficjalne",
            "kind": "checkpoint",
        },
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


async def test_schedule_ics_export(
    api_client: AsyncClient,
    session: AsyncSession,
    force_authenticate: ForceAuthenticate,
):
    organizer = await create_user(session, "organizer@example.com")
    hackathon = await create_hackathon(session, organizer)
    force_authenticate(organizer)
    created = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/schedule",
        json=schedule_payload(hackathon, title="Otwarcie; ALC"),
    )
    assert created.status_code == 201

    response = await api_client.get(f"/api/hackathons/{hackathon.public_id}/schedule/schedule.ics")
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/calendar")
    body = response.text
    assert "BEGIN:VCALENDAR" in body
    assert "X-WR-CALNAME:Schedule Test Hackathon" in body
    assert "BEGIN:VEVENT" in body
    assert r"SUMMARY:Otwarcie\; ALC" in body
    assert "LOCATION:Aula" in body
    assert "END:VCALENDAR" in body
    assert body.endswith("\r\n")


async def test_schedule_signup_flow_with_capacity(
    api_client: AsyncClient,
    session: AsyncSession,
    force_authenticate: ForceAuthenticate,
):
    organizer = await create_user(session, "organizer@example.com")
    hackathon = await create_hackathon(session, organizer)
    participant = await create_user(session, "participant@example.com")
    other = await create_user(session, "other@example.com")
    session.add_all(
        [
            Registration(
                user=participant,
                hackathon=hackathon,
                status=RegistrationStatus.ACCEPTED,
            ),
            Registration(
                user=other,
                hackathon=hackathon,
                status=RegistrationStatus.ACCEPTED,
            ),
        ]
    )
    await session.commit()

    force_authenticate(organizer)
    payload = schedule_payload(hackathon, title="Warsztaty")
    payload["capacity"] = 1
    created = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/schedule",
        json=payload,
    )
    assert created.status_code == 201
    assert created.json()["capacity"] == 1
    item_id = created.json()["public_id"]

    force_authenticate(participant)
    listed = await api_client.get(f"/api/hackathons/{hackathon.public_id}/schedule")
    assert listed.json()[0]["signups_count"] == 0

    signed_up = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/schedule/{item_id}/signup"
    )
    assert signed_up.status_code == 201

    duplicate = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/schedule/{item_id}/signup"
    )
    assert duplicate.status_code == 409
    assert duplicate.json()["error_code"] == "SCHEDULE_ALREADY_SIGNED_UP"

    force_authenticate(other)
    full = await api_client.post(f"/api/hackathons/{hackathon.public_id}/schedule/{item_id}/signup")
    assert full.status_code == 201
    assert full.json()["status"] == "waitlisted"
    assert full.json()["position"] == 1

    listed = await api_client.get(f"/api/hackathons/{hackathon.public_id}/schedule")
    assert listed.json()[0]["signups_count"] == 1

    force_authenticate(participant)
    cancelled = await api_client.delete(
        f"/api/hackathons/{hackathon.public_id}/schedule/{item_id}/signup"
    )
    assert cancelled.status_code == 204

    force_authenticate(participant)
    missing = await api_client.delete(
        f"/api/hackathons/{hackathon.public_id}/schedule/{item_id}/signup"
    )
    assert missing.status_code == 404
    assert missing.json()["error_code"] == "SCHEDULE_SIGNUP_NOT_FOUND"

    force_authenticate(organizer)
    signups = await api_client.get(
        f"/api/hackathons/{hackathon.public_id}/schedule/{item_id}/signups"
    )
    assert signups.status_code == 200
    assert [u["email"] for u in signups.json()["items"]][0].endswith("other@example.com")
    assert signups.json()["items"][0]["status"] == "signed_up"

    force_authenticate(other)
    forbidden = await api_client.get(
        f"/api/hackathons/{hackathon.public_id}/schedule/{item_id}/signups"
    )
    assert forbidden.status_code == 403


async def test_schedule_signup_closed(
    api_client: AsyncClient,
    session: AsyncSession,
    force_authenticate: ForceAuthenticate,
):
    organizer = await create_user(session, "organizer@example.com")
    hackathon = await create_hackathon(session, organizer)
    participant = await create_user(session, "participant@example.com")
    session.add(
        Registration(
            user=participant,
            hackathon=hackathon,
            status=RegistrationStatus.ACCEPTED,
        )
    )
    await session.commit()

    force_authenticate(organizer)
    payload = schedule_payload(hackathon, title="Panel")
    payload["registration_opens"] = False
    created = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/schedule",
        json=payload,
    )
    item_id = created.json()["public_id"]

    force_authenticate(participant)
    closed = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/schedule/{item_id}/signup"
    )
    assert closed.status_code == 409
    assert closed.json()["error_code"] == "SCHEDULE_SIGNUP_CLOSED"


async def test_schedule_waitlist_promotes_on_cancel(
    api_client: AsyncClient,
    session: AsyncSession,
    force_authenticate: ForceAuthenticate,
):
    organizer = await create_user(session, "organizer@example.com")
    hackathon = await create_hackathon(session, organizer)
    first = await create_user(session, "first@example.com")
    second = await create_user(session, "second@example.com")
    session.add_all(
        [
            Registration(
                user=first,
                hackathon=hackathon,
                status=RegistrationStatus.ACCEPTED,
            ),
            Registration(
                user=second,
                hackathon=hackathon,
                status=RegistrationStatus.ACCEPTED,
            ),
        ]
    )
    await session.commit()

    force_authenticate(organizer)
    payload = schedule_payload(hackathon, title="Warsztaty")
    payload["capacity"] = 1
    created = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/schedule",
        json=payload,
    )
    item_id = created.json()["public_id"]

    force_authenticate(first)
    signed = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/schedule/{item_id}/signup"
    )
    assert signed.status_code == 201
    assert signed.json() == {"status": "signed_up", "position": None}

    force_authenticate(second)
    waitlisted = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/schedule/{item_id}/signup"
    )
    assert waitlisted.status_code == 201
    assert waitlisted.json() == {"status": "waitlisted", "position": 1}

    force_authenticate(first)
    cancelled = await api_client.delete(
        f"/api/hackathons/{hackathon.public_id}/schedule/{item_id}/signup"
    )
    assert cancelled.status_code == 204

    notifications = list(
        await session.scalars(
            select(Notification).where(
                Notification.user_id == second.id,
                Notification.kind == "signup_promoted",
            )
        )
    )
    assert len(notifications) == 1
    assert notifications[0].title == "Warsztaty"

    force_authenticate(organizer)
    signups = await api_client.get(
        f"/api/hackathons/{hackathon.public_id}/schedule/{item_id}/signups"
    )
    assert signups.json()["items"][0]["email"].endswith("second@example.com")
    assert signups.json()["items"][0]["status"] == "signed_up"

    listed = await api_client.get(
        f"/api/hackathons/{hackathon.public_id}/schedule"
    )
    assert listed.json()[0]["signups_count"] == 1
