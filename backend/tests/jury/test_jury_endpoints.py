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
        name="Jury Test Hackathon",
        description="Hackathon with jury.",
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


def test_jury_routes_are_registered():
    paths = set(app.openapi()["paths"])
    assert {
        "/api/hackathons/{hackathon_public_id}/jury",
        "/api/hackathons/{hackathon_public_id}/jury/{juror_public_id}",
        "/api/hackathons/{hackathon_public_id}/jury/{juror_public_id}/assignments",
        "/api/hackathons/{hackathon_public_id}/jury/me/categories",
    }.issubset(paths)


async def test_manager_adds_juror_assigns_category_and_juror_evaluates(
    api_client: AsyncClient,
    session: AsyncSession,
    force_authenticate: ForceAuthenticate,
):
    admin = await create_user(session, "admin@example.com", role=UserRole.ADMIN)
    juror_user = await create_user(session, "juror@example.com")
    participant = await create_user(session, "participant@example.com")
    hackathon = await create_hackathon(session, admin)

    team = Team(
        hackathon=hackathon,
        name="Jury Crew",
        join_code=uuid.uuid4().hex[:8].upper(),
    )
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

    force_authenticate(admin)
    category = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/competition-categories",
        json={
            "name": "AI Track",
            "description": "AI.",
            "criteria": [{"name": "Innovation", "max_points": 10}],
            "submission_deadline": (
                datetime.now(UTC) + timedelta(hours=12)
            ).isoformat(),
        },
    )
    assert category.status_code == 201
    category_id = category.json()["public_id"]

    juror_created = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/jury",
        json={"email": juror_user.email},
    )
    assert juror_created.status_code == 201
    juror_id = juror_created.json()["public_id"]

    notifications = list(
        await session.scalars(
            select(Notification).where(
                Notification.user_id == juror_user.id,
                Notification.kind == "juror_invited",
            )
        )
    )
    assert len(notifications) == 1

    duplicate = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/jury",
        json={"email": juror_user.email},
    )
    assert duplicate.status_code == 409
    assert duplicate.json()["error_code"] == "JUROR_ALREADY_ASSIGNED"

    assignment = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/jury/{juror_id}/assignments",
        json={"category_public_id": category_id},
    )
    assert assignment.status_code == 204

    force_authenticate(participant)
    entry = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/competition-categories/{category_id}/entries",
        json={"github_url": "https://github.com/team/project"},
    )
    assert entry.status_code == 200
    entry_id = entry.json()["public_id"]

    force_authenticate(admin)
    closed = await api_client.patch(
        f"/api/hackathons/{hackathon.public_id}/competition-categories/{category_id}",
        json={
            "submission_deadline": (
                datetime.now(UTC) - timedelta(minutes=1)
            ).isoformat()
        },
    )
    assert closed.status_code == 200

    force_authenticate(juror_user)
    my_categories = await api_client.get(
        f"/api/hackathons/{hackathon.public_id}/jury/me/categories"
    )
    assert my_categories.status_code == 200
    assert my_categories.json()[0]["public_id"] == category_id

    juror_entries = await api_client.get(
        f"/api/hackathons/{hackathon.public_id}/competition-categories/{category_id}/entries"
    )
    assert juror_entries.status_code == 200
    assert juror_entries.json()["total"] == 1

    evaluation = await api_client.patch(
        f"/api/hackathons/{hackathon.public_id}/competition-categories/{category_id}"
        f"/entries/{entry_id}/evaluation",
        json={
            "criterion_scores": [{"criterion_index": 0, "points": 9}],
            "feedback": "Bardzo dobre.",
        },
    )
    assert evaluation.status_code == 200
    assert float(evaluation.json()["score"]) == 9.0

    leaderboard = await api_client.get(
        f"/api/hackathons/{hackathon.public_id}/competition-categories/{category_id}/leaderboard"
    )
    assert leaderboard.status_code == 200
    assert leaderboard.json()["items"][0]["team_name"] == "Jury Crew"


async def test_unassigned_juror_and_stranger_cannot_evaluate(
    api_client: AsyncClient,
    session: AsyncSession,
    force_authenticate: ForceAuthenticate,
):
    admin = await create_user(session, "admin@example.com", role=UserRole.ADMIN)
    juror_user = await create_user(session, "juror@example.com")
    stranger = await create_user(session, "stranger@example.com")
    hackathon = await create_hackathon(session, admin)
    await session.commit()

    force_authenticate(admin)
    category = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/competition-categories",
        json={
            "name": "Design",
            "description": "Design.",
            "criteria": [{"name": "Design", "max_points": 10}],
            "submission_deadline": (
                datetime.now(UTC) + timedelta(hours=12)
            ).isoformat(),
        },
    )
    category_id = category.json()["public_id"]
    juror_created = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/jury",
        json={"email": juror_user.email},
    )
    juror_id = juror_created.json()["public_id"]

    force_authenticate(juror_user)
    forbidden_list = await api_client.get(
        f"/api/hackathons/{hackathon.public_id}/competition-categories/{category_id}/entries"
    )
    assert forbidden_list.status_code == 403

    force_authenticate(stranger)
    forbidden_eval = await api_client.patch(
        f"/api/hackathons/{hackathon.public_id}/competition-categories/{category_id}"
        f"/entries/{uuid.uuid4()}/evaluation",
        json={"score": 5},
    )
    assert forbidden_eval.status_code == 403
