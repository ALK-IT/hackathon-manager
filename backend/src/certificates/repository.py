import uuid

from sqlalchemy import exists, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from src.attendance.models import CheckIn
from src.certificates.models import Certificate
from src.registration.models import Registration, RegistrationStatus


class CertificateRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def existing_pairs(self, hackathon_id: int) -> set[int]:
        result = await self.session.scalars(
            select(Certificate.user_id).where(
                Certificate.hackathon_id == hackathon_id
            )
        )
        return set(result.all())

    async def eligible_registrations(
        self, hackathon_id: int
    ) -> list[Registration]:
        result = await self.session.scalars(
            select(Registration)
            .where(
                Registration.hackathon_id == hackathon_id,
                Registration.status == RegistrationStatus.ACCEPTED,
                exists().where(CheckIn.registration_id == Registration.id),
            )
            .options(selectinload(Registration.user))
        )
        return list(result.all())

    async def add_all(self, certificates: list[Certificate]) -> None:
        self.session.add_all(certificates)
        await self.session.flush()

    async def get_by_public_id(self, public_id: uuid.UUID) -> Certificate | None:
        result = await self.session.scalars(
            select(Certificate)
            .where(Certificate.public_id == public_id)
            .options(selectinload(Certificate.hackathon))
        )
        return result.one_or_none()

    async def list_for_user(self, user_id: int) -> list[Certificate]:
        result = await self.session.scalars(
            select(Certificate)
            .where(Certificate.user_id == user_id)
            .options(selectinload(Certificate.hackathon))
            .order_by(Certificate.issued_at.desc())
        )
        return list(result.all())

    async def list_for_hackathon(self, hackathon_id: int) -> list[Certificate]:
        result = await self.session.scalars(
            select(Certificate)
            .where(Certificate.hackathon_id == hackathon_id)
            .options(selectinload(Certificate.hackathon))
            .order_by(Certificate.recipient_name)
        )
        return list(result.all())

    async def commit(self) -> None:
        await self.session.commit()

    async def rollback(self) -> None:
        await self.session.rollback()
