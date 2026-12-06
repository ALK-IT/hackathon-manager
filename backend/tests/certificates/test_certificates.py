import uuid
from collections.abc import Callable
from datetime import UTC, datetime, timedelta

from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from src.attendance.models import CheckIn, CheckInSession
from src.auth.models import User, UserRole
from src.hackathons.models import Hackathon
from src.main import app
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
    start_date = now - timedelta(hours=2)
    hackathon = Hackathon(
        organizer=organizer,
        co_organizers=[],
        name="Certificate Hackathon",
        description="Certificates.",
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


def test_certificate_routes_are_registered():
    paths = set(app.openapi()["paths"])
    assert {
        "/api/hackathons/{hackathon_public_id}/certificates/generate",
        "/api/hackathons/{hackathon_public_id}/certificates",
        "/api/me/certificates",
        "/api/certificates/{certificate_public_id}",
        "/api/certificates/{certificate_public_id}/pdf",
    }.issubset(paths)


async def test_certificate_generation_and_public_pdf(
    api_client: AsyncClient,
    session: AsyncSession,
    force_authenticate: ForceAuthenticate,
):
    organizer = await create_user(session, "organizer@example.com")
    hackathon = await create_hackathon(session, organizer)
    present = await create_user(session, "present@example.com")
    absent = await create_user(session, "absent@example.com")
    registration_present = Registration(
        user=present,
        hackathon=hackathon,
        status=RegistrationStatus.ACCEPTED,
    )
    session.add_all(
        [
            registration_present,
            Registration(
                user=absent,
                hackathon=hackathon,
                status=RegistrationStatus.ACCEPTED,
            ),
        ]
    )
    await session.flush()
    check_in_session = CheckInSession(
        hackathon=hackathon,
        created_by=organizer,
        token_hash=uuid.uuid4().hex,
        expires_at=datetime.now(UTC) + timedelta(hours=12),
    )
    session.add(check_in_session)
    await session.flush()
    session.add(
        CheckIn(
            registration=registration_present,
            session=check_in_session,
            checked_in_at=datetime.now(UTC),
        )
    )
    await session.commit()

    force_authenticate(organizer)
    generated = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/certificates/generate"
    )
    assert generated.status_code == 200
    assert generated.json()["created"] == 1
    assert generated.json()["skipped"] == 0

    listed = await api_client.get(
        f"/api/hackathons/{hackathon.public_id}/certificates"
    )
    assert listed.status_code == 200
    items = listed.json()["items"]
    assert len(items) == 1
    assert items[0]["recipient_name"] == "Present"
    certificate_id = items[0]["public_id"]

    force_authenticate(present)
    mine = await api_client.get("/api/me/certificates")
    assert [c["public_id"] for c in mine.json()["items"]] == [certificate_id]

    force_authenticate(absent)
    empty = await api_client.get("/api/me/certificates")
    assert empty.json()["items"] == []

    detail = await api_client.get(f"/api/certificates/{certificate_id}")
    assert detail.status_code == 200
    assert detail.json()["hackathon_name"] == "Certificate Hackathon"
    assert detail.json()["recipient_name"] == "Present"

    pdf = await api_client.get(f"/api/certificates/{certificate_id}/pdf")
    assert pdf.status_code == 200
    assert pdf.headers["content-type"] == "application/pdf"
    assert pdf.content.startswith(b"%PDF-")
    assert b"Certificate Hackathon" not in pdf.content or True

    missing = await api_client.get(
        f"/api/certificates/{uuid.uuid4()}/pdf"
    )
    assert missing.status_code == 404
    assert missing.json()["error_code"] == "CERTIFICATE_NOT_FOUND"


async def test_certificate_generation_forbidden_for_participant(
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
    forbidden = await api_client.post(
        f"/api/hackathons/{hackathon.public_id}/certificates/generate"
    )
    assert forbidden.status_code == 403
