import uuid
from collections.abc import Callable
from datetime import UTC, datetime, timedelta

from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from src.auth.models import User, UserRole
from src.hackathons.models import Hackathon
from src.main import app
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


async def create_hackathon(
    session: AsyncSession,
    organizer: User,
) -> Hackathon:
    now = datetime.now(UTC)
    start_date = now - timedelta(hours=1)
    hackathon = Hackathon(
        organizer=organizer,
        co_organizers=[],
        name="Competition Test Hackathon",
        description="Hackathon with competition categories.",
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


async def create_team_with_participant(
    session: AsyncSession,
    hackathon: Hackathon,
    participant: User,
) -> Team:
    team = Team(
        hackathon=hackathon,
        name="Competition Crew",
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
    await session.flush()
    return team


def category_payload(
    *,
    name: str = "Best Use of AI",
    deadline_offset_hours: int = 12,
) -> dict:
    return {
        "name": name,
        "description": "AI-driven solutions.",
        "criteria": [
            {"name": "Innowacyjność", "description": "", "max_points": 10},
            {"name": "Wykonanie", "description": "", "max_points": 10},
        ],
        "submission_deadline": (
            datetime.now(UTC) + timedelta(hours=deadline_offset_hours)
        ).isoformat(),
    }


def test_competition_routes_are_registered():
    paths = set(app.openapi()["paths"])
    assert {
        "/api/hackathons/{hackathon_public_id}/competition-categories",
        "/api/hackathons/{hackathon_public_id}/competition-categories/{category_public_id}",
        "/api/hackathons/{hackathon_public_id}/competition-categories/{category_public_id}/entries",
        "/api/hackathons/{hackathon_public_id}/competition-categories/{category_public_id}/entries/mine",
    }.issubset(paths)


async def test_manager_crud_on_categories(
    api_client: AsyncClient,
    session: AsyncSession,
    force_authenticate: ForceAuthenticate,
):
    admin = await create_user(session, "admin@example.com", role=UserRole.ADMIN)
    hackathon = await create_hackathon(session, admin)
    await session.commit()
    force_authenticate(admin)

    created = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/competition-categories",
        json=category_payload(),
    )
    assert created.status_code == 201
    category = created.json()
    assert category["name"] == "Best Use of AI"
    assert len(category["criteria"]) == 2

    duplicate = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/competition-categories",
        json=category_payload(),
    )
    assert duplicate.status_code == 409
    assert duplicate.json()["error_code"] == "COMPETITION_CATEGORY_NAME_TAKEN"

    updated = await api_client.patch(
        f"/api/hackathons/{hackathon.public_id}/competition-categories/{category['public_id']}",
        json={
            "description": "Updated description.",
            "description_en": "Updated description.",
        },
    )
    assert updated.status_code == 200
    assert updated.json()["description"] == "Updated description."

    deleted = await api_client.delete(
        f"/api/hackathons/{hackathon.public_id}/competition-categories/{category['public_id']}"
    )
    assert deleted.status_code == 204

    listing = await api_client.get(f"/api/hackathons/{hackathon.public_id}/competition-categories")
    assert listing.json() == []


async def test_invalid_deadline_is_rejected(
    api_client: AsyncClient,
    session: AsyncSession,
    force_authenticate: ForceAuthenticate,
):
    admin = await create_user(session, "admin@example.com", role=UserRole.ADMIN)
    hackathon = await create_hackathon(session, admin)
    await session.commit()
    force_authenticate(admin)

    response = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/competition-categories",
        json=category_payload(deadline_offset_hours=48),
    )
    assert response.status_code == 422
    assert response.json()["error_code"] == "INVALID_SUBMISSION_DEADLINE"


async def test_participant_sees_only_visible_categories(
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
    visible = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/competition-categories",
        json=category_payload(name="Visible"),
    )
    hidden_payload = category_payload(name="Hidden")
    hidden_payload["visible_from"] = (datetime.now(UTC) + timedelta(hours=6)).isoformat()
    hidden = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/competition-categories",
        json=hidden_payload,
    )
    assert visible.status_code == 201
    assert hidden.status_code == 201

    force_authenticate(participant)
    listing = await api_client.get(f"/api/hackathons/{hackathon.public_id}/competition-categories")
    assert listing.status_code == 200
    names = [item["name"] for item in listing.json()]
    assert names == ["Visible"]


async def test_team_submits_and_overwrites_entry_until_deadline(
    api_client: AsyncClient,
    session: AsyncSession,
    force_authenticate: ForceAuthenticate,
):
    admin = await create_user(session, "admin@example.com", role=UserRole.ADMIN)
    hackathon = await create_hackathon(session, admin)
    participant = await create_user(session, "participant@example.com")
    await create_team_with_participant(session, hackathon, participant)
    await session.commit()

    force_authenticate(admin)
    created = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/competition-categories",
        json=category_payload(),
    )
    category_id = created.json()["public_id"]

    force_authenticate(participant)
    first = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/competition-categories/{category_id}/entries",
        json={"github_url": "https://github.com/team/project"},
    )
    assert first.status_code == 200
    assert first.json()["github_url"] == "https://github.com/team/project"
    assert first.json()["team"]["name"] == "Competition Crew"

    overwritten = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/competition-categories/{category_id}/entries",
        json={"github_url": "https://github.com/team/project-v2"},
    )
    assert overwritten.status_code == 200
    assert overwritten.json()["github_url"] == "https://github.com/team/project-v2"
    assert overwritten.json()["public_id"] == first.json()["public_id"]

    mine = await api_client.get(
        f"/api/hackathons/{hackathon.public_id}/competition-categories/{category_id}/entries/mine"
    )
    assert mine.status_code == 200
    assert mine.json()["github_url"] == "https://github.com/team/project-v2"


async def test_entry_rejected_after_deadline(
    api_client: AsyncClient,
    session: AsyncSession,
    force_authenticate: ForceAuthenticate,
):
    admin = await create_user(session, "admin@example.com", role=UserRole.ADMIN)
    hackathon = await create_hackathon(session, admin)
    participant = await create_user(session, "participant@example.com")
    await create_team_with_participant(session, hackathon, participant)
    await session.commit()

    force_authenticate(admin)
    expired_payload = category_payload(name="Closed")
    expired_payload["submission_deadline"] = (datetime.now(UTC) - timedelta(minutes=5)).isoformat()
    expired_payload["visible_from"] = (datetime.now(UTC) - timedelta(hours=2)).isoformat()
    created = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/competition-categories",
        json=expired_payload,
    )
    assert created.status_code == 201
    category_id = created.json()["public_id"]

    force_authenticate(participant)
    response = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/competition-categories/{category_id}/entries",
        json={"github_url": "https://github.com/team/late"},
    )
    assert response.status_code == 409
    assert response.json()["error_code"] == "SUBMISSION_DEADLINE_PASSED"


async def test_manager_lists_entries_participant_cannot(
    api_client: AsyncClient,
    session: AsyncSession,
    force_authenticate: ForceAuthenticate,
):
    admin = await create_user(session, "admin@example.com", role=UserRole.ADMIN)
    hackathon = await create_hackathon(session, admin)
    participant = await create_user(session, "participant@example.com")
    await create_team_with_participant(session, hackathon, participant)
    await session.commit()

    force_authenticate(admin)
    created = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/competition-categories",
        json=category_payload(),
    )
    category_id = created.json()["public_id"]

    force_authenticate(participant)
    entry = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/competition-categories/{category_id}/entries",
        json={"github_url": "https://github.com/team/project"},
    )
    assert entry.status_code == 200

    listing = await api_client.get(
        f"/api/hackathons/{hackathon.public_id}/competition-categories/{category_id}/entries"
    )
    assert listing.status_code == 403
    assert listing.json()["error_code"] == "COMPETITION_CATEGORY_PERMISSION_DENIED"

    force_authenticate(admin)
    manager_listing = await api_client.get(
        f"/api/hackathons/{hackathon.public_id}/competition-categories/{category_id}/entries"
    )
    assert manager_listing.status_code == 200
    assert manager_listing.json()["total"] == 1
    assert manager_listing.json()["items"][0]["team"]["name"] == "Competition Crew"


async def test_participant_without_team_cannot_submit(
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
        f"/api/hackathons/{hackathon.public_id}/competition-categories",
        json=category_payload(),
    )
    category_id = created.json()["public_id"]

    force_authenticate(participant)
    response = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/competition-categories/{category_id}/entries",
        json={"github_url": "https://github.com/team/project"},
    )
    assert response.status_code == 409
    assert response.json()["error_code"] == "TEAM_REQUIRED_FOR_SUBMISSION"


async def test_manager_evaluates_entry_after_deadline(
    api_client: AsyncClient,
    session: AsyncSession,
    force_authenticate: ForceAuthenticate,
):
    admin = await create_user(session, "admin@example.com", role=UserRole.ADMIN)
    hackathon = await create_hackathon(session, admin)
    participant = await create_user(session, "participant@example.com")
    await create_team_with_participant(session, hackathon, participant)
    await session.commit()

    force_authenticate(admin)
    created = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/competition-categories",
        json=category_payload(name="Ocena"),
    )
    category_id = created.json()["public_id"]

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
        json={"submission_deadline": (datetime.now(UTC) - timedelta(minutes=5)).isoformat()},
    )
    assert closed.status_code == 200
    evaluation = await api_client.patch(
        f"/api/hackathons/{hackathon.public_id}/competition-categories/{category_id}"
        f"/entries/{entry_id}/evaluation",
        json={
            "criterion_scores": [
                {"criterion_index": 0, "points": 8},
                {"criterion_index": 1, "points": 9},
            ],
            "feedback": "Solidna praca.",
        },
    )
    assert evaluation.status_code == 200
    assert float(evaluation.json()["score"]) == 17.0
    assert evaluation.json()["evaluated_by"]["name"].startswith("Admin")
    assert evaluation.json()["feedback"] == "Solidna praca."

    force_authenticate(participant)
    mine = await api_client.get(
        f"/api/hackathons/{hackathon.public_id}/competition-categories/{category_id}/entries/mine"
    )
    assert mine.status_code == 200
    assert float(mine.json()["evaluation"]["score"]) == 17.0


async def test_evaluation_rejected_before_deadline_and_invalid_scores(
    api_client: AsyncClient,
    session: AsyncSession,
    force_authenticate: ForceAuthenticate,
):
    admin = await create_user(session, "admin@example.com", role=UserRole.ADMIN)
    hackathon = await create_hackathon(session, admin)
    participant = await create_user(session, "participant@example.com")
    await create_team_with_participant(session, hackathon, participant)
    await session.commit()

    force_authenticate(admin)
    created = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/competition-categories",
        json=category_payload(name="Otwarty"),
    )
    category_id = created.json()["public_id"]

    force_authenticate(participant)
    entry = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/competition-categories/{category_id}/entries",
        json={"github_url": "https://github.com/team/project"},
    )
    entry_id = entry.json()["public_id"]

    force_authenticate(admin)
    too_early = await api_client.patch(
        f"/api/hackathons/{hackathon.public_id}/competition-categories/{category_id}"
        f"/entries/{entry_id}/evaluation",
        json={"score": 5},
    )
    assert too_early.status_code == 409
    assert too_early.json()["error_code"] == "SUBMISSION_NOT_CLOSED"

    closed = await api_client.patch(
        f"/api/hackathons/{hackathon.public_id}/competition-categories/{category_id}",
        json={"submission_deadline": (datetime.now(UTC) - timedelta(minutes=1)).isoformat()},
    )
    assert closed.status_code == 200
    expired_id = category_id
    expired_entry_id = entry_id

    invalid = await api_client.patch(
        f"/api/hackathons/{hackathon.public_id}/competition-categories/{expired_id}"
        f"/entries/{expired_entry_id}/evaluation",
        json={
            "criterion_scores": [
                {"criterion_index": 0, "points": 11},
                {"criterion_index": 1, "points": 5},
            ],
        },
    )
    assert invalid.status_code == 422
    assert invalid.json()["error_code"] == "INVALID_CRITERION_SCORES"


async def test_category_leaderboard_visibility(
    api_client: AsyncClient,
    session: AsyncSession,
    force_authenticate: ForceAuthenticate,
):
    admin = await create_user(session, "admin@example.com", role=UserRole.ADMIN)
    hackathon = await create_hackathon(session, admin)
    participant = await create_user(session, "participant@example.com")
    await create_team_with_participant(session, hackathon, participant)
    await session.commit()

    force_authenticate(admin)
    created = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/competition-categories",
        json=category_payload(name="Ranking"),
    )
    category_id = created.json()["public_id"]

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
        json={"submission_deadline": (datetime.now(UTC) - timedelta(minutes=5)).isoformat()},
    )
    assert closed.status_code == 200
    evaluated = await api_client.patch(
        f"/api/hackathons/{hackathon.public_id}/competition-categories/{category_id}"
        f"/entries/{entry_id}/evaluation",
        json={
            "criterion_scores": [
                {"criterion_index": 0, "points": 7},
                {"criterion_index": 1, "points": 8},
            ],
        },
    )
    assert evaluated.status_code == 200

    force_authenticate(participant)
    hidden = await api_client.get(
        f"/api/hackathons/{hackathon.public_id}/competition-categories/{category_id}/leaderboard"
    )
    assert hidden.status_code == 403
    assert hidden.json()["error_code"] == "COMPETITION_CATEGORY_PERMISSION_DENIED"

    force_authenticate(admin)
    visible = await api_client.patch(
        f"/api/hackathons/{hackathon.public_id}/competition-categories/{category_id}",
        json={"results_visible": True},
    )
    assert visible.status_code == 200
    assert visible.json()["results_visible"] is True

    leaderboard = await api_client.get(
        f"/api/hackathons/{hackathon.public_id}/competition-categories/{category_id}/leaderboard"
    )
    assert leaderboard.status_code == 200
    assert leaderboard.json()["items"][0]["team_name"] == "Competition Crew"
    assert float(leaderboard.json()["items"][0]["total_score"]) == 15.0


async def test_community_voting_flow(
    api_client: AsyncClient,
    session: AsyncSession,
    force_authenticate: ForceAuthenticate,
):
    admin = await create_user(session, "admin@example.com", role=UserRole.ADMIN)
    hackathon = await create_hackathon(session, admin)
    voter = await create_user(session, "voter@example.com")
    rival_team_participant = await create_user(session, "rival@example.com")
    from src.teams.models import Team

    own_team = Team(
        hackathon=hackathon,
        name="Voters",
        join_code=uuid.uuid4().hex[:8].upper(),
    )
    rival_team = Team(
        hackathon=hackathon,
        name="Rivals",
        join_code=uuid.uuid4().hex[:8].upper(),
    )
    session.add_all([own_team, rival_team])
    await session.flush()
    session.add_all(
        [
            Registration(
                user=voter,
                hackathon=hackathon,
                team=own_team,
                status=RegistrationStatus.ACCEPTED,
            ),
            Registration(
                user=rival_team_participant,
                hackathon=hackathon,
                team=rival_team,
                status=RegistrationStatus.ACCEPTED,
            ),
        ]
    )
    await session.commit()

    force_authenticate(admin)
    category = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/competition-categories",
        json=category_payload(name="Voting"),
    )
    category_id = category.json()["public_id"]

    force_authenticate(rival_team_participant)
    rival_entry = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/competition-categories/{category_id}/entries",
        json={"github_url": "https://github.com/rivals/project"},
    )
    rival_entry_id = rival_entry.json()["public_id"]

    force_authenticate(voter)
    own_entry = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/competition-categories/{category_id}/entries",
        json={"github_url": "https://github.com/voters/project"},
    )

    closed = await api_client.patch(
        f"/api/hackathons/{hackathon.public_id}/competition-categories/{category_id}",
        json={"voting_enabled": True},
    )
    force_authenticate(admin)
    closed = await api_client.patch(
        f"/api/hackathons/{hackathon.public_id}/competition-categories/{category_id}",
        json={
            "voting_enabled": True,
            "submission_deadline": (datetime.now(UTC) - timedelta(minutes=1)).isoformat(),
        },
    )
    assert closed.status_code == 200
    assert closed.json()["voting_enabled"] is True

    force_authenticate(voter)
    own_vote = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/competition-categories/{category_id}/votes",
        json={"entry_public_id": own_entry.json()["public_id"]},
    )
    assert own_vote.status_code == 409
    assert own_vote.json()["error_code"] == "CANNOT_VOTE_FOR_OWN_TEAM"

    vote = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/competition-categories/{category_id}/votes",
        json={"entry_public_id": rival_entry_id},
    )
    assert vote.status_code == 200

    mine = await api_client.get(
        f"/api/hackathons/{hackathon.public_id}/competition-categories/{category_id}/votes/mine"
    )
    assert mine.json()["entry_id"] == rival_entry_id

    retracted = await api_client.delete(
        f"/api/hackathons/{hackathon.public_id}/competition-categories/{category_id}/votes/mine"
    )
    assert retracted.status_code == 204

    gone = await api_client.get(
        f"/api/hackathons/{hackathon.public_id}/competition-categories/{category_id}/votes/mine"
    )
    assert gone.status_code == 404
    assert gone.json()["error_code"] == "VOTE_NOT_FOUND"


async def test_participant_can_list_entries_only_when_voting_enabled(
    api_client: AsyncClient,
    session: AsyncSession,
    force_authenticate: ForceAuthenticate,
):
    admin = await create_user(session, "admin@example.com", role=UserRole.ADMIN)
    hackathon = await create_hackathon(session, admin)
    participant = await create_user(session, "voter@example.com")
    team = Team(hackathon=hackathon, name="Voters", join_code=uuid.uuid4().hex[:8].upper())
    other_team = Team(hackathon=hackathon, name="Rivals", join_code=uuid.uuid4().hex[:8].upper())
    session.add_all([team, other_team])
    await session.flush()
    session.add_all(
        [
            Registration(
                user=participant,
                hackathon=hackathon,
                team=team,
                status=RegistrationStatus.ACCEPTED,
            ),
            Registration(
                user=await create_user(session, "rival@example.com"),
                hackathon=hackathon,
                team=other_team,
                status=RegistrationStatus.ACCEPTED,
            ),
        ]
    )
    await session.commit()

    force_authenticate(admin)
    category = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/competition-categories",
        json=category_payload(name="Voting visibility"),
    )
    category_id = category.json()["public_id"]

    rival = await create_user(session, "rival2@example.com")
    session.add(
        Registration(
            user=rival,
            hackathon=hackathon,
            team=other_team,
            status=RegistrationStatus.ACCEPTED,
        )
    )
    await session.commit()

    force_authenticate(rival)
    entry = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/competition-categories/{category_id}/entries",
        json={"github_url": "https://github.com/rivals/project"},
    )
    assert entry.status_code == 200

    force_authenticate(participant)
    forbidden = await api_client.get(
        f"/api/hackathons/{hackathon.public_id}/competition-categories/{category_id}/entries"
    )
    assert forbidden.status_code == 403

    force_authenticate(admin)
    await api_client.patch(
        f"/api/hackathons/{hackathon.public_id}/competition-categories/{category_id}",
        json={"voting_enabled": True},
    )

    force_authenticate(participant)
    allowed = await api_client.get(
        f"/api/hackathons/{hackathon.public_id}/competition-categories/{category_id}/entries"
    )
    assert allowed.status_code == 200
    assert allowed.json()["total"] == 1
