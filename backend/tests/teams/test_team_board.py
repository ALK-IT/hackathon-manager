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
        name="Team Board Hackathon",
        description="Teams board.",
        start_date=start_date,
        end_date=now + timedelta(days=1),
        registration_opens_at=start_date - timedelta(days=2),
        registration_deadline=start_date - timedelta(days=1),
        registration_open=False,
        capacity=50,
        max_team_size=2,
        teams_enabled=True,
    )
    session.add(hackathon)
    await session.flush()
    return hackathon


def test_team_board_routes_are_registered():
    paths = set(app.openapi()["paths"])
    assert {
        "/api/hackathons/{hackathon_public_id}/teams/board",
        "/api/hackathons/{hackathon_public_id}/teams/{team_public_id}/recruiting",
        "/api/hackathons/{hackathon_public_id}/teams/{team_public_id}/applications",
        "/api/hackathons/{hackathon_public_id}/teams/{team_public_id}/applications/mine",
    }.issubset(paths)


async def test_team_board_application_flow(
    api_client: AsyncClient,
    session: AsyncSession,
    force_authenticate: ForceAuthenticate,
):
    organizer = await create_user(session, "organizer@example.com")
    hackathon = await create_hackathon(session, organizer)
    member = await create_user(session, "member@example.com")
    applicant = await create_user(session, "applicant@example.com")
    team = Team(
        hackathon=hackathon,
        name="Alpha",
        join_code=uuid.uuid4().hex[:8].upper(),
    )
    session.add(team)
    await session.flush()
    session.add_all(
        [
            Registration(
                user=member,
                hackathon=hackathon,
                team=team,
                status=RegistrationStatus.ACCEPTED,
            ),
            Registration(
                user=applicant,
                hackathon=hackathon,
                status=RegistrationStatus.ACCEPTED,
            ),
        ]
    )
    await session.commit()

    force_authenticate(applicant)
    empty_board = await api_client.get(
        f"/api/hackathons/{hackathon.public_id}/teams/board"
    )
    assert empty_board.json()["items"] == []

    force_authenticate(organizer)
    recruiting = await api_client.patch(
        f"/api/hackathons/{hackathon.public_id}/teams/{team.public_id}/recruiting",
        json={"recruiting": True},
    )
    assert recruiting.status_code == 200
    assert recruiting.json()["recruiting"] is True

    force_authenticate(applicant)
    board = await api_client.get(
        f"/api/hackathons/{hackathon.public_id}/teams/board"
    )
    assert board.json()["items"][0]["name"] == "Alpha"
    assert board.json()["items"][0]["free_seats"] == 1

    application = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/teams/{team.public_id}/applications",
        json={"message": "Frontend developer"},
    )
    assert application.status_code == 201
    assert application.json()["status"] == "pending"
    application_id = application.json()["public_id"]

    duplicate = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/teams/{team.public_id}/applications",
        json={},
    )
    assert duplicate.status_code == 409
    assert duplicate.json()["error_code"] == "TEAM_APPLICATION_EXISTS"

    force_authenticate(organizer)
    listed = await api_client.get(
        f"/api/hackathons/{hackathon.public_id}/teams/{team.public_id}/applications"
    )
    assert listed.json()["items"][0]["status"] == "pending"

    accepted = await api_client.patch(
        f"/api/hackathons/{hackathon.public_id}/teams/{team.public_id}/applications/{application_id}",
        json={"action": "accept"},
    )
    assert accepted.status_code == 200
    assert accepted.json()["status"] == "accepted"

    registration = (
        await session.scalars(
            select(Registration).where(Registration.user_id == applicant.id)
        )
    ).one()
    assert registration.team_id == team.id

    notifications = list(
        await session.scalars(
            select(Notification).where(
                Notification.user_id == applicant.id,
                Notification.kind == "team_changed",
            )
        )
    )
    assert len(notifications) == 1


async def test_withdraw_and_decline_application(
    api_client: AsyncClient,
    session: AsyncSession,
    force_authenticate: ForceAuthenticate,
):
    organizer = await create_user(session, "organizer@example.com")
    hackathon = await create_hackathon(session, organizer)
    applicant = await create_user(session, "applicant@example.com")
    other = await create_user(session, "other@example.com")
    team = Team(
        hackathon=hackathon,
        name="Beta",
        join_code=uuid.uuid4().hex[:8].upper(),
        recruiting=True,
    )
    session.add(team)
    await session.flush()
    session.add_all(
        [
            Registration(
                user=applicant,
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

    force_authenticate(applicant)
    application = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/teams/{team.public_id}/applications",
        json={},
    )
    assert application.status_code == 201

    withdrawn = await api_client.delete(
        f"/api/hackathons/{hackathon.public_id}/teams/{team.public_id}/applications/mine"
    )
    assert withdrawn.status_code == 204

    again = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/teams/{team.public_id}/applications",
        json={},
    )
    assert again.status_code == 201
    application_id = again.json()["public_id"]

    force_authenticate(other)
    not_mine = await api_client.delete(
        f"/api/hackathons/{hackathon.public_id}/teams/{team.public_id}/applications/mine"
    )
    assert not_mine.status_code == 404

    force_authenticate(organizer)
    declined = await api_client.patch(
        f"/api/hackathons/{hackathon.public_id}/teams/{team.public_id}/applications/{application_id}",
        json={"action": "decline"},
    )
    assert declined.status_code == 200
    assert declined.json()["status"] == "declined"

    force_authenticate(applicant)
    closed = await api_client.delete(
        f"/api/hackathons/{hackathon.public_id}/teams/{team.public_id}/applications/mine"
    )
    assert closed.status_code == 409
    assert closed.json()["error_code"] == "TEAM_APPLICATION_CLOSED"
