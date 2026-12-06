import uuid
from collections.abc import Callable
from datetime import UTC, datetime, timedelta

from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from src.auth.models import User, UserRole
from src.hackathons.models import Hackathon
from src.main import app
from src.registration.models import Registration, RegistrationStatus

ForceAuthenticate = Callable[[User | None], None]

QUESTIONS = [
    {"question": "Jak oceniasz wydarzenie?", "type": "scale_1_5", "required": True},
    {"question": "Co poprawilibyśmy?", "type": "text", "required": False},
]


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
    start_date = now - timedelta(days=2)
    hackathon = Hackathon(
        organizer=organizer,
        co_organizers=[],
        name="Survey Hackathon",
        description="Surveys.",
        start_date=start_date,
        end_date=now - timedelta(hours=1),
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


def test_survey_routes_are_registered():
    paths = set(app.openapi()["paths"])
    assert {
        "/api/hackathons/{hackathon_public_id}/surveys",
        "/api/me/surveys",
        "/api/surveys/{survey_public_id}",
        "/api/surveys/{survey_public_id}/responses",
        "/api/surveys/{survey_public_id}/results",
    }.issubset(paths)


async def test_survey_full_flow(
    api_client: AsyncClient,
    session: AsyncSession,
    force_authenticate: ForceAuthenticate,
):
    organizer = await create_user(session, "organizer@example.com")
    hackathon = await create_hackathon(session, organizer)
    participant = await create_user(session, "participant@example.com")
    outsider = await create_user(session, "outsider@example.com")
    session.add(
        Registration(
            user=participant,
            hackathon=hackathon,
            status=RegistrationStatus.ACCEPTED,
        )
    )
    await session.commit()

    force_authenticate(organizer)
    created = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/surveys",
        json={
            "title": "Feedback 2026",
            "description": "Podziel się opinią",
            "questions": QUESTIONS,
        },
    )
    assert created.status_code == 201
    survey_id = created.json()["public_id"]
    assert created.json()["is_open"] is False

    opened = await api_client.patch(
        f"/api/surveys/{survey_id}",
        json={"is_open": True},
    )
    assert opened.status_code == 200
    assert opened.json()["is_open"] is True

    force_authenticate(participant)
    mine = await api_client.get("/api/me/surveys")
    assert [s["public_id"] for s in mine.json()["items"]] == [survey_id]
    assert mine.json()["items"][0]["answered"] is False

    answered = await api_client.post(
        f"/api/surveys/{survey_id}/responses",
        json={"answers": [{"answer": 5}, {"answer": "Nic, było świetnie"}]},
    )
    assert answered.status_code == 201

    duplicate = await api_client.post(
        f"/api/surveys/{survey_id}/responses",
        json={"answers": [{"answer": 1}, {"answer": ""}]},
    )
    assert duplicate.status_code == 409
    assert duplicate.json()["error_code"] == "SURVEY_ALREADY_ANSWERED"

    invalid = await api_client.post(
        f"/api/surveys/{survey_id}/responses",
        json={"answers": [{"answer": 7}]},
    )
    assert invalid.status_code == 409

    mine = await api_client.get("/api/me/surveys")
    assert mine.json()["items"][0]["answered"] is True

    force_authenticate(outsider)
    not_participant = await api_client.post(
        f"/api/surveys/{survey_id}/responses",
        json={"answers": [{"answer": 4}, {"answer": ""}]},
    )
    assert not_participant.status_code == 403
    assert not_participant.json()["error_code"] == "SURVEY_NOT_PARTICIPANT"

    force_authenticate(organizer)
    results = await api_client.get(f"/api/surveys/{survey_id}/results")
    assert results.status_code == 200
    body = results.json()
    assert body["responses_count"] == 1
    assert body["questions"][0]["average"] == 5.0
    assert body["questions"][0]["distribution"]["5"] == 1
    assert body["questions"][1]["texts"] == ["Nic, było świetnie"]

    closed = await api_client.patch(
        f"/api/surveys/{survey_id}",
        json={"is_open": False},
    )
    assert closed.status_code == 200

    listed = await api_client.get(
        f"/api/hackathons/{hackathon.public_id}/surveys"
    )
    assert listed.json()["items"][0]["responses_count"] == 1

    deleted = await api_client.delete(f"/api/surveys/{survey_id}")
    assert deleted.status_code == 204


async def test_survey_closed_for_submissions(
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
    created = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/surveys",
        json={"title": "Ankieta", "questions": QUESTIONS[:1]},
    )
    survey_id = created.json()["public_id"]

    force_authenticate(participant)
    closed = await api_client.post(
        f"/api/surveys/{survey_id}/responses",
        json={"answers": [{"answer": 3}]},
    )
    assert closed.status_code == 409
    assert closed.json()["error_code"] == "SURVEY_CLOSED"

    force_authenticate(participant)
    forbidden_results = await api_client.get(
        f"/api/surveys/{survey_id}/results"
    )
    assert forbidden_results.status_code == 403
