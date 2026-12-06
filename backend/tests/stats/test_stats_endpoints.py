import uuid
from datetime import UTC, datetime, timedelta

from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from src.auth.models import User, UserRole
from src.hackathons.models import Hackathon
from src.registration.models import Registration, RegistrationStatus
from src.teams.models import Team
from tests.conftest import ForceAuthenticate


async def create_user(
    session: AsyncSession,
    email: str,
    role: UserRole = UserRole.USER,
) -> User:
    user = User(
        public_id=uuid.uuid4(),
        email=email,
        name="Stat Test",
        password_hash="test-password-hash",
        role=role,
    )
    session.add(user)
    await session.flush()
    return user


async def create_hackathon(session: AsyncSession, organizer: User) -> Hackathon:
    now = datetime.now(UTC)
    hackathon = Hackathon(
        organizer=organizer,
        co_organizers=[],
        name="Stats Test Hackathon",
        description="Hackathon for stats.",
        start_date=now - timedelta(hours=1),
        end_date=now + timedelta(days=1),
        registration_opens_at=now - timedelta(days=2),
        registration_deadline=now - timedelta(days=1),
        registration_open=False,
        capacity=50,
        max_team_size=2,
        teams_enabled=True,
    )
    session.add(hackathon)
    await session.flush()
    return hackathon


async def test_stats_endpoint_aggregates_data(
    api_client: AsyncClient,
    session: AsyncSession,
    force_authenticate: ForceAuthenticate,
):
    organizer = await create_user(session, "organizer@example.com")
    hackathon = await create_hackathon(session, organizer)
    participant = await create_user(session, "participant@example.com")
    team = Team(hackathon=hackathon, name="Team A", join_code="AAAA1111")
    session.add(team)
    await session.flush()
    session.add(
        Registration(
            user=participant,
            hackathon=hackathon,
            team=team,
            status=RegistrationStatus.ACCEPTED,
        )
    )
    await session.commit()

    force_authenticate(organizer)
    response = await api_client.get(
        f"/api/hackathons/{hackathon.public_id}/stats"
    )
    assert response.status_code == 200
    body = response.json()
    assert body["registrations"]["total"] == 1
    assert body["registrations"]["accepted"] == 1
    assert body["teams"]["total"] == 1
    assert body["teams"]["with_free_seats"] == 1
    assert body["teams"]["full"] == 0
    assert body["teams"]["average_size"] == 1.0
    assert body["attendance"]["accepted"] == 1
    assert body["attendance"]["checked_in"] == 0
    assert body["competition_categories"] == []
    assert body["tasks"] == []
    assert body["resources"]["items_total"] == 0


async def test_stats_endpoint_forbidden_for_participant(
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

    force_authenticate(participant)
    response = await api_client.get(
        f"/api/hackathons/{hackathon.public_id}/stats"
    )
    assert response.status_code == 403
    assert response.json()["error_code"] == "STATS_PERMISSION_DENIED"
