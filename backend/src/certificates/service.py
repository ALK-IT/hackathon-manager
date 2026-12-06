import uuid

from sqlalchemy.exc import SQLAlchemyError

from src.auth.models import User
from src.certificates.exceptions import CertificateNotFoundError
from src.certificates.models import Certificate
from src.certificates.pdf import build_certificate_pdf
from src.certificates.repository import CertificateRepository
from src.certificates.schemas import (
    CertificateDetailResponse,
    CertificateGenerateResult,
    CertificateResponse,
)
from src.hackathons.access import can_manage_hackathon
from src.hackathons.exceptions import HackathonNotFoundError
from src.hackathons.repository import HackathonRepository
from src.teams.exceptions import TeamPermissionDeniedError


class CertificateService:
    def __init__(
        self,
        repository: CertificateRepository,
        hackathon_repository: HackathonRepository,
    ) -> None:
        self.repository = repository
        self.hackathon_repository = hackathon_repository

    async def generate(
        self,
        hackathon_public_id: uuid.UUID,
        current_user: User,
    ) -> CertificateGenerateResult:
        hackathon = await self._get_managed_hackathon(
            hackathon_public_id,
            current_user,
        )
        registrations = await self.repository.eligible_registrations(
            hackathon.id
        )
        existing = await self.repository.existing_pairs(hackathon.id)
        pending = [
            registration
            for registration in registrations
            if registration.user_id not in existing
        ]
        certificates = [
            Certificate(
                hackathon_id=hackathon.id,
                user_id=registration.user_id,
                recipient_name=registration.user.name,
            )
            for registration in pending
        ]
        try:
            if certificates:
                await self.repository.add_all(certificates)
            await self.repository.commit()
        except SQLAlchemyError:
            await self.repository.rollback()
            raise
        return CertificateGenerateResult(
            created=len(certificates),
            skipped=len(registrations) - len(certificates),
        )

    async def list_for_hackathon(
        self,
        hackathon_public_id: uuid.UUID,
        current_user: User,
    ) -> list[Certificate]:
        hackathon = await self._get_managed_hackathon(
            hackathon_public_id,
            current_user,
        )
        return await self.repository.list_for_hackathon(hackathon.id)

    async def list_for_user(
        self,
        current_user: User,
    ) -> list[Certificate]:
        return await self.repository.list_for_user(current_user.id)

    async def get_detail(self, certificate_public_id: uuid.UUID) -> Certificate:
        certificate = await self.repository.get_by_public_id(
            certificate_public_id
        )
        if certificate is None:
            raise CertificateNotFoundError()
        return certificate

    async def get_detail_response(
        self,
        certificate_public_id: uuid.UUID,
    ) -> CertificateDetailResponse:
        certificate = await self.get_detail(certificate_public_id)
        return CertificateDetailResponse(
            public_id=certificate.public_id,
            recipient_name=certificate.recipient_name,
            hackathon_name=certificate.hackathon.name,
            issued_at=certificate.issued_at,
        )

    async def build_pdf(self, certificate_public_id: uuid.UUID) -> bytes:
        certificate = await self.get_detail(certificate_public_id)
        return build_certificate_pdf(certificate)

    async def list_responses(
        self,
        current_user: User,
    ) -> list[CertificateResponse]:
        certificates = await self.list_for_user(current_user)
        return [
            CertificateResponse.model_validate(certificate)
            for certificate in certificates
        ]

    async def _get_managed_hackathon(
        self,
        public_id: uuid.UUID,
        current_user: User,
    ):
        hackathon = await self.hackathon_repository.get_active_by_public_id(
            public_id
        )
        if hackathon is None:
            raise HackathonNotFoundError()
        if not can_manage_hackathon(hackathon, current_user):
            raise TeamPermissionDeniedError()
        return hackathon
