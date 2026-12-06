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
from src.teams.models import Team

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
        name="Team Manager Hackathon",
        description="Teams managed by organizer.",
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


async def create_registration(
    session: AsyncSession,
    hackathon: Hackathon,
    user: User,
    *,
    team: Team | None = None,
) -> Registration:
    registration = Registration(
        user=user,
        hackathon=hackathon,
        team=team,
        status=RegistrationStatus.ACCEPTED,
    )
    session.add(registration)
    await session.flush()
    return registration


def test_manager_team_routes_are_registered():
    paths = set(app.openapi()["paths"])
    assert {
        "/api/hackathons/{hackathon_public_id}/teams",
        "/api/hackathons/{hackathon_public_id}/teams/{team_public_id}",
        "/api/hackathons/{hackathon_public_id}/teams/{team_public_id}/members",
        "/api/hackathons/{hackathon_public_id}/teams/{team_public_id}/members/{registration_public_id}",
    }.issubset(paths)


async def test_manager_creates_renames_and_deletes_empty_team(
    api_client: AsyncClient,
    session: AsyncSession,
    force_authenticate: ForceAuthenticate,
):
    admin = await create_user(session, "admin@example.com", role=UserRole.ADMIN)
    hackathon = await create_hackathon(session, admin)
    await session.commit()
    force_authenticate(admin)

    created = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/teams",
        json={"name": "Alfa"},
    )
    assert created.status_code == 201
    team_id = created.json()["public_id"]

    duplicate = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/teams",
        json={"name": "Alfa"},
    )
    assert duplicate.status_code == 409
    assert duplicate.json()["error_code"] == "TEAM_NAME_TAKEN"

    renamed = await api_client.patch(
        f"/api/hackathons/{hackathon.public_id}/teams/{team_id}",
        json={"name": "Beta"},
    )
    assert renamed.status_code == 200
    assert renamed.json()["name"] == "Beta"

    deleted = await api_client.delete(
        f"/api/hackathons/{hackathon.public_id}/teams/{team_id}"
    )
    assert deleted.status_code == 204


async def test_manager_moves_member_between_teams_and_notifies(
    api_client: AsyncClient,
    session: AsyncSession,
    force_authenticate: ForceAuthenticate,
):
    admin = await create_user(session, "admin@example.com", role=UserRole.ADMIN)
    hackathon = await create_hackathon(session, admin)
    participant = await create_user(session, "participant@example.com")
    await session.commit()
    force_authenticate(admin)

    source = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/teams",
        json={"name": "Zrodlo"},
    )
    target = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/teams",
        json={"name": "Cel"},
    )
    source_id = source.json()["public_id"]
    target_id = target.json()["public_id"]

    await session.refresh(hackathon)
    participant_registration = await create_registration(
        session, hackathon, participant
    )
    team = (
        await session.scalars(select(Team).where(Team.public_id == source_id))
    ).one()
    participant_registration.team = team
    await session.commit()

    moved = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/teams/{target_id}/members",
        json={"registration_public_id": str(participant_registration.public_id)},
    )
    assert moved.status_code == 200
    assert moved.json()["name"] == "Cel"
    assert len(moved.json()["participants"]) == 1

    notifications = list(
        await session.scalars(
            select(Notification).where(
                Notification.user_id == participant.id,
                Notification.kind == "team_changed",
            )
        )
    )
    assert len(notifications) == 1
    assert "Cel" in notifications[0].message

    await session.refresh(participant_registration)
    target_team = (
        await session.scalars(select(Team).where(Team.public_id == target_id))
    ).one()
    assert participant_registration.team_id == target_team.id


async def test_manager_cannot_move_when_target_full(
    api_client: AsyncClient,
    session: AsyncSession,
    force_authenticate: ForceAuthenticate,
):
    admin = await create_user(session, "admin@example.com", role=UserRole.ADMIN)
    hackathon = await create_hackathon(session, admin)
    participant = await create_user(session, "participant@example.com")
    await session.commit()
    force_authenticate(admin)

    target = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/teams",
        json={"name": "Pelny"},
    )
    target_id = target.json()["public_id"]

    registration = await create_registration(session, hackathon, participant)
    await session.commit()

    moved = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/teams/{target_id}/members",
        json={"registration_public_id": str(registration.public_id)},
    )
    assert moved.status_code == 200

    other = await create_user(session, "other@example.com")
    other_registration = await create_registration(session, hackathon, other)
    await session.commit()

    hackathon.max_team_size = 1
    await session.commit()
    moved = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/teams/{target_id}/members",
        json={"registration_public_id": str(other_registration.public_id)},
    )
    assert moved.status_code == 409
    assert moved.json()["error_code"] == "TEAM_FULL"


async def test_manager_detaches_member(
    api_client: AsyncClient,
    session: AsyncSession,
    force_authenticate: ForceAuthenticate,
):
    admin = await create_user(session, "admin@example.com", role=UserRole.ADMIN)
    hackathon = await create_hackathon(session, admin)
    participant = await create_user(session, "participant@example.com")
    await session.commit()
    force_authenticate(admin)

    team_response = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/teams",
        json={"name": "Ekipa"},
    )
    team_id = team_response.json()["public_id"]
    team = (
        await session.scalars(select(Team).where(Team.public_id == team_id))
    ).one()
    registration = await create_registration(session, hackathon, participant)
    registration.team = team
    await session.commit()

    detached = await api_client.delete(
        f"/api/hackathons/{hackathon.public_id}/teams/{team_id}"
        f"/members/{registration.public_id}"
    )
    assert detached.status_code == 204
    await session.refresh(registration)
    assert registration.team_id is None

    delete_blocked = await api_client.delete(
        f"/api/hackathons/{hackathon.public_id}/teams/{team_id}"
    )
    assert delete_blocked.status_code == 204


async def test_participant_cannot_manage_teams(
    api_client: AsyncClient,
    session: AsyncSession,
    force_authenticate: ForceAuthenticate,
):
    admin = await create_user(session, "admin@example.com", role=UserRole.ADMIN)
    hackathon = await create_hackathon(session, admin)
    participant = await create_user(session, "participant@example.com")
    await session.commit()
    force_authenticate(participant)

    response = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/teams",
        json={"name": "Nieuprawniona"},
    )
    assert response.status_code == 403
    assert response.json()["error_code"] == "TEAM_PERMISSION_DENIED"
