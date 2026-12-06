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


async def create_hackathon(
    session: AsyncSession,
    organizer: User,
) -> Hackathon:
    now = datetime.now(UTC)
    start_date = now - timedelta(hours=1)
    hackathon = Hackathon(
        organizer=organizer,
        co_organizers=[],
        name="Article Test Hackathon",
        description="Hackathon with articles.",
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
    status: RegistrationStatus,
) -> Registration:
    registration = Registration(
        user=user,
        hackathon=hackathon,
        status=status,
    )
    session.add(registration)
    await session.flush()
    return registration


def test_article_routes_are_registered():
    paths = set(app.openapi()["paths"])
    assert {
        "/api/hackathons/{hackathon_public_id}/articles",
        "/api/hackathons/{hackathon_public_id}/articles/{article_public_id}",
    }.issubset(paths)


async def test_manager_creates_draft_publishes_and_notifies_participants(
    api_client: AsyncClient,
    session: AsyncSession,
    force_authenticate: ForceAuthenticate,
):
    admin = await create_user(session, "admin@example.com", role=UserRole.ADMIN)
    hackathon = await create_hackathon(session, admin)
    accepted = await create_user(session, "accepted@example.com")
    pending = await create_user(session, "pending@example.com")
    await create_registration(session, hackathon, accepted, status=RegistrationStatus.ACCEPTED)
    await create_registration(session, hackathon, pending, status=RegistrationStatus.PENDING)
    await session.commit()
    force_authenticate(admin)

    create_response = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/articles",
        json={"title": "Otwarcie hackathonu", "content": "Startujemy o 10:00."},
    )
    assert create_response.status_code == 201
    article = create_response.json()
    assert article["is_published"] is False
    assert article["published_at"] is None

    publish_response = await api_client.patch(
        f"/api/hackathons/{hackathon.public_id}/articles/{article['public_id']}",
        json={"is_published": True},
    )
    assert publish_response.status_code == 200
    assert publish_response.json()["is_published"] is True
    assert publish_response.json()["published_at"] is not None

    accepted_notifications = list(
        await session.scalars(
            select(Notification).where(
                Notification.user_id == accepted.id,
                Notification.kind == "article_published",
            )
        )
    )
    assert len(accepted_notifications) == 1
    assert accepted_notifications[0].title == "Otwarcie hackathonu"
    assert (
        accepted_notifications[0].target_url
        == f"/hackathons/{hackathon.public_id}?article={article['public_id']}"
    )

    pending_notifications = list(
        await session.scalars(select(Notification).where(Notification.user_id == pending.id))
    )
    assert pending_notifications == []


async def test_create_published_article_notifies_once(
    api_client: AsyncClient,
    session: AsyncSession,
    force_authenticate: ForceAuthenticate,
):
    admin = await create_user(session, "admin@example.com", role=UserRole.ADMIN)
    hackathon = await create_hackathon(session, admin)
    participant = await create_user(session, "participant@example.com")
    await create_registration(session, hackathon, participant, status=RegistrationStatus.ACCEPTED)
    await session.commit()
    force_authenticate(admin)

    create_response = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/articles",
        json={
            "title": "Wyniki",
            "content": "Znamy wyniki.",
            "is_published": True,
        },
    )
    assert create_response.status_code == 201

    edit_response = await api_client.patch(
        f"/api/hackathons/{hackathon.public_id}/articles/{create_response.json()['public_id']}",
        json={"content": "Znamy wyniki. Gratulacje!"},
    )
    assert edit_response.status_code == 200

    notifications = list(
        await session.scalars(
            select(Notification).where(
                Notification.user_id == participant.id,
                Notification.kind == "article_published",
            )
        )
    )
    assert len(notifications) == 1


async def test_participant_sees_only_published_articles(
    api_client: AsyncClient,
    session: AsyncSession,
    force_authenticate: ForceAuthenticate,
):
    admin = await create_user(session, "admin@example.com", role=UserRole.ADMIN)
    hackathon = await create_hackathon(session, admin)
    participant = await create_user(session, "participant@example.com")
    await create_registration(session, hackathon, participant, status=RegistrationStatus.ACCEPTED)
    await session.commit()
    force_authenticate(admin)

    draft = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/articles",
        json={"title": "Szkic", "content": "Treść szkicu."},
    )
    published = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/articles",
        json={"title": "Ogłoszenie", "content": "Treść ogłoszenia.", "is_published": True},
    )
    assert draft.status_code == 201
    assert published.status_code == 201

    force_authenticate(participant)
    list_response = await api_client.get(f"/api/hackathons/{hackathon.public_id}/articles")
    assert list_response.status_code == 200
    titles = [item["title"] for item in list_response.json()]
    assert titles == ["Ogłoszenie"]

    detail_response = await api_client.get(
        f"/api/hackathons/{hackathon.public_id}/articles/{draft.json()['public_id']}"
    )
    assert detail_response.status_code == 404
    assert detail_response.json()["error_code"] == "ARTICLE_NOT_FOUND"


async def test_pending_participant_cannot_list_articles(
    api_client: AsyncClient,
    session: AsyncSession,
    force_authenticate: ForceAuthenticate,
):
    admin = await create_user(session, "admin@example.com", role=UserRole.ADMIN)
    hackathon = await create_hackathon(session, admin)
    pending = await create_user(session, "pending@example.com")
    await create_registration(session, hackathon, pending, status=RegistrationStatus.PENDING)
    outsider = await create_user(session, "outsider@example.com")
    await session.commit()

    force_authenticate(pending)
    response = await api_client.get(f"/api/hackathons/{hackathon.public_id}/articles")
    assert response.status_code == 403
    assert response.json()["error_code"] == "REGISTRATION_NOT_ACCEPTED"

    force_authenticate(outsider)
    response = await api_client.get(f"/api/hackathons/{hackathon.public_id}/articles")
    assert response.status_code == 403


async def test_non_manager_cannot_create_articles(
    api_client: AsyncClient,
    session: AsyncSession,
    force_authenticate: ForceAuthenticate,
):
    admin = await create_user(session, "admin@example.com", role=UserRole.ADMIN)
    hackathon = await create_hackathon(session, admin)
    participant = await create_user(session, "participant@example.com")
    await create_registration(session, hackathon, participant, status=RegistrationStatus.ACCEPTED)
    await session.commit()

    force_authenticate(participant)
    response = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/articles",
        json={"title": "Nieuprawniony", "content": "Nie powinno się udać."},
    )
    assert response.status_code == 403
    assert response.json()["error_code"] == "ARTICLE_PERMISSION_DENIED"


async def test_manager_updates_and_deletes_article(
    api_client: AsyncClient,
    session: AsyncSession,
    force_authenticate: ForceAuthenticate,
):
    admin = await create_user(session, "admin@example.com", role=UserRole.ADMIN)
    hackathon = await create_hackathon(session, admin)
    await session.commit()
    force_authenticate(admin)

    created = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/articles",
        json={"title": "Zmiana harmonogramu", "content": "Prezentacje o 16:00."},
    )
    article_id = created.json()["public_id"]

    update_response = await api_client.patch(
        f"/api/hackathons/{hackathon.public_id}/articles/{article_id}",
        json={"title": "Zmiana harmonogramu", "content": "Prezentacje o 17:00."},
    )
    assert update_response.status_code == 200
    assert update_response.json()["content"] == "Prezentacje o 17:00."

    delete_response = await api_client.delete(
        f"/api/hackathons/{hackathon.public_id}/articles/{article_id}"
    )
    assert delete_response.status_code == 204

    list_response = await api_client.get(f"/api/hackathons/{hackathon.public_id}/articles")
    assert list_response.json() == []


async def test_announcement_is_published_immediately(
    api_client: AsyncClient,
    session: AsyncSession,
    force_authenticate: ForceAuthenticate,
):
    organizer = await create_user(session, "organizer@example.com")
    hackathon = await create_hackathon(session, organizer)
    await session.commit()
    force_authenticate(organizer)

    created = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/articles",
        json={
            "title": "Start prezentacji",
            "content": "Aula główna, 5 minut.",
            "is_announcement": True,
        },
    )
    assert created.status_code == 201
    body = created.json()
    assert body["is_announcement"] is True
    assert body["is_published"] is True
    assert body["published_at"] is not None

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
    listed = await api_client.get(
        f"/api/hackathons/{hackathon.public_id}/articles"
    )
    assert [a["public_id"] for a in listed.json()] == [body["public_id"]]
