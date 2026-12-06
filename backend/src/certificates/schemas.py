import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict


class CertificateGenerateResult(BaseModel):
    created: int
    skipped: int


class CertificateResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    public_id: uuid.UUID
    recipient_name: str
    issued_at: datetime


class CertificateDetailResponse(BaseModel):
    public_id: uuid.UUID
    recipient_name: str
    hackathon_name: str
    issued_at: datetime


class CertificateListResponse(BaseModel):
    items: list[CertificateResponse]
