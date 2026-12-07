from typing import Annotated

from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession

from src.certificates.repository import CertificateRepository
from src.certificates.service import CertificateService
from src.database import get_session
from src.hackathons.repository import HackathonRepository


def get_certificate_service(
    session: Annotated[AsyncSession, Depends(get_session)],
) -> CertificateService:
    return CertificateService(
        CertificateRepository(session),
        HackathonRepository(session),
    )
