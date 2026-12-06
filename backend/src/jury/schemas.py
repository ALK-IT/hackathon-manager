import uuid

from pydantic import BaseModel, ConfigDict, EmailStr, Field

from src.jury.models import HackathonJuror


class JurorCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: EmailStr


class JurorAssignmentCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    category_public_id: uuid.UUID


class JurorUserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    public_id: uuid.UUID
    name: str
    email: str


class JurorCategoryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    public_id: uuid.UUID
    name: str


class JurorResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    public_id: uuid.UUID
    user: JurorUserResponse
    categories: list[JurorCategoryResponse]

    @classmethod
    def from_juror(cls, juror: HackathonJuror) -> "JurorResponse":
        return cls(
            public_id=juror.public_id,
            user=JurorUserResponse.model_validate(juror.user),
            categories=[
                JurorCategoryResponse.model_validate(assignment.category)
                for assignment in juror.assignments
            ],
        )


class JurorListResponse(BaseModel):
    items: list[JurorResponse]
