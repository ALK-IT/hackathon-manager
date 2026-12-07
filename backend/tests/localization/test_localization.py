import uuid
from datetime import UTC, datetime, timedelta

from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from src.auth.models import User, UserRole
from src.hackathons.models import Hackathon
from src.registration.models import Registration, RegistrationStatus
from tests.conftest import ForceAuthenticate


async def create_user(
    session: AsyncSession,
    email: str,
    language: str = "pl",
    role: UserRole = UserRole.USER,
) -> User:
    user = User(
        public_id=uuid.uuid4(),
        email=email,
        name="i18n Test",
        password_hash="test-password-hash",
        language=language,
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
        name="i18n Hackathon",
        description="Hackathon for i18n.",
        start_date=now - timedelta(hours=1),
        end_date=now + timedelta(days=1),
        registration_opens_at=now - timedelta(days=2),
        registration_deadline=now - timedelta(days=1),
        registration_open=False,
        capacity=50,
        max_team_size=4,
        teams_enabled=True,
    )
    session.add(hackathon)
    await session.flush()
    return hackathon


async def test_articles_localized_with_fallback(
    api_client: AsyncClient,
    session: AsyncSession,
    force_authenticate: ForceAuthenticate,
):
    organizer = await create_user(session, "organizer@example.com")
    hackathon = await create_hackathon(session, organizer)
    participant_pl = await create_user(session, "pl@example.com", language="pl")
    participant_en = await create_user(session, "en@example.com", language="en")
    session.add_all(
        [
            Registration(
                user=participant_pl,
                hackathon=hackathon,
                status=RegistrationStatus.ACCEPTED,
            ),
            Registration(
                user=participant_en,
                hackathon=hackathon,
                status=RegistrationStatus.ACCEPTED,
            ),
        ]
    )
    await session.commit()

    force_authenticate(organizer)
    created = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/articles",
        json={
            "title": "Witajcie",
            "content": "Treść polska",
            "title_en": "Welcome",
            "content_en": "English content",
            "is_published": True,
        },
    )
    assert created.status_code == 201
    assert created.json()["title"] == "Witajcie"
    article_id = created.json()["public_id"]

    force_authenticate(participant_pl)
    pl = await api_client.get(f"/api/hackathons/{hackathon.public_id}/articles/{article_id}")
    assert pl.json()["title"] == "Witajcie"
    assert pl.json()["content"] == "Treść polska"

    force_authenticate(participant_en)
    en = await api_client.get(
        f"/api/hackathons/{hackathon.public_id}/articles/{article_id}",
        headers={"Accept-Language": "en"},
    )
    assert en.json()["title"] == "Welcome"
    assert en.json()["content"] == "English content"

    pl_header = await api_client.get(
        f"/api/hackathons/{hackathon.public_id}/articles/{article_id}",
        headers={"Accept-Language": "pl-PL,pl;q=0.9"},
    )
    assert pl_header.json()["title"] == "Witajcie"


async def test_category_and_schedule_fallback_to_base(
    api_client: AsyncClient,
    session: AsyncSession,
    force_authenticate: ForceAuthenticate,
):
    organizer = await create_user(session, "organizer@example.com")
    hackathon = await create_hackathon(session, organizer)
    await session.commit()

    force_authenticate(organizer)
    category = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/competition-categories",
        json={
            "name": "Kategoria",
            "description": "Opis",
            "submission_deadline": (datetime.now(UTC) + timedelta(hours=12)).isoformat(),
        },
    )
    assert category.status_code == 201
    assert category.json()["name_en"] == "Kategoria"

    starts_at = hackathon.start_date + timedelta(minutes=30)
    item = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/schedule",
        json={
            "title": "Otwarcie",
            "title_en": "Opening",
            "description": "Start wydarzenia",
            "starts_at": starts_at.isoformat(),
            "ends_at": (starts_at + timedelta(hours=1)).isoformat(),
            "kind": "talk",
        },
    )
    assert item.status_code == 201
    assert item.json()["title"] == "Otwarcie"
    assert item.json()["title_en"] == "Opening"

    listed_en = await api_client.get(
        f"/api/hackathons/{hackathon.public_id}/schedule",
        headers={"Accept-Language": "en"},
    )
    assert listed_en.json()[0]["title"] == "Opening"
    assert listed_en.json()[0]["description"] == "Start wydarzenia"


async def test_public_read_access_without_auth(
    api_client: AsyncClient,
    session: AsyncSession,
    force_authenticate: ForceAuthenticate,
):
    organizer = await create_user(session, "organizer@example.com")
    hackathon = await create_hackathon(session, organizer)
    await session.commit()
    force_authenticate(organizer)

    await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/articles",
        json={
            "title": "Public article",
            "content": "Visible to everyone.",
            "is_published": True,
        },
    )
    await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/articles",
        json={"title": "Draft", "content": "Hidden."},
    )
    starts_at = hackathon.start_date + timedelta(minutes=30)
    item = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/schedule",
        json={
            "title": "Otwarcie",
            "description": "Start",
            "starts_at": starts_at.isoformat(),
            "ends_at": (starts_at + timedelta(hours=1)).isoformat(),
            "kind": "talk",
        },
    )
    assert item.status_code == 201
    category = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/competition-categories",
        json={
            "name": "Kategoria",
            "submission_deadline": (datetime.now(UTC) + timedelta(hours=12)).isoformat(),
        },
    )
    assert category.status_code == 201

    force_authenticate(None)
    listed_articles = await api_client.get(f"/api/hackathons/{hackathon.public_id}/articles")
    assert listed_articles.status_code == 200
    assert [a["title"] for a in listed_articles.json()] == ["Public article"]

    schedule = await api_client.get(f"/api/hackathons/{hackathon.public_id}/schedule")
    assert schedule.status_code == 200
    assert schedule.json()[0]["title"] == "Otwarcie"

    categories = await api_client.get(
        f"/api/hackathons/{hackathon.public_id}/competition-categories"
    )
    assert categories.status_code == 200
    assert [c["name"] for c in categories.json()] == ["Kategoria"]

    ics = await api_client.get(f"/api/hackathons/{hackathon.public_id}/schedule/schedule.ics")
    assert ics.status_code == 200
    assert "BEGIN:VCALENDAR" in ics.text

    signups = await api_client.get(
        f"/api/hackathons/{hackathon.public_id}/schedule/{schedule.json()[0]['public_id']}/signups"
    )
    assert signups.status_code == 401

    entries = await api_client.get(
        f"/api/hackathons/{hackathon.public_id}/competition-categories/{category.json()['public_id']}/entries"
    )
    assert entries.status_code == 401

    stats = await api_client.get(f"/api/hackathons/{hackathon.public_id}/stats")
    assert stats.status_code == 401
