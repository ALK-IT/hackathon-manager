import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Header, Response, status

from src.auth.dependencies import get_current_user
from src.auth.models import User
from src.certificates.dependencies import get_certificate_service
from src.certificates.schemas import (
    CertificateDetailResponse,
    CertificateGenerateResult,
    CertificateListResponse,
)
from src.certificates.service import CertificateService

router = APIRouter(prefix="/api", tags=["certificates"])


@router.post(
    "/hackathons/{hackathon_public_id}/certificates/generate",
    response_model=CertificateGenerateResult,
)
async def generate_certificates(
    hackathon_public_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[CertificateService, Depends(get_certificate_service)],
) -> CertificateGenerateResult:
    return await service.generate(hackathon_public_id, current_user)


@router.get(
    "/hackathons/{hackathon_public_id}/certificates",
    response_model=CertificateListResponse,
)
async def list_hackathon_certificates(
    hackathon_public_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[CertificateService, Depends(get_certificate_service)],
) -> CertificateListResponse:
    certificates = await service.list_for_hackathon(
        hackathon_public_id,
        current_user,
    )
    return CertificateListResponse(
        items=[
            {
                "public_id": certificate.public_id,
                "recipient_name": certificate.recipient_name,
                "issued_at": certificate.issued_at,
            }
            for certificate in certificates
        ]
    )


@router.get(
    "/me/certificates",
    response_model=CertificateListResponse,
)
async def list_my_certificates(
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[CertificateService, Depends(get_certificate_service)],
) -> CertificateListResponse:
    items = await service.list_responses(current_user)
    return CertificateListResponse(items=items)


@router.get(
    "/certificates/{certificate_public_id}",
    response_model=CertificateDetailResponse,
)
async def get_certificate_detail(
    certificate_public_id: uuid.UUID,
    service: Annotated[CertificateService, Depends(get_certificate_service)],
) -> CertificateDetailResponse:
    return await service.get_detail_response(certificate_public_id)


@router.get(
    "/certificates/{certificate_public_id}/pdf",
)
async def get_certificate_pdf(
    certificate_public_id: uuid.UUID,
    service: Annotated[CertificateService, Depends(get_certificate_service)],
    accept_language: Annotated[str | None, Header(alias="Accept-Language")] = None,
) -> Response:
    content = await service.build_pdf(certificate_public_id)
    filename = f"certificate-{certificate_public_id}.pdf"
    return Response(
        content=content,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
