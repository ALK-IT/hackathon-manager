import uuid
from datetime import datetime
from urllib.parse import urlsplit, urlunsplit

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    field_validator,
    model_validator,
)

from src.competition.models import CompetitionCategory, CompetitionEntry


def _normalize_text(value: object) -> object:
    if isinstance(value, str):
        return value.strip()
    return value


def _validate_timezone(value: datetime | None) -> datetime | None:
    if value is not None and (value.tzinfo is None or value.utcoffset() is None):
        raise ValueError("Datetime must include a timezone")
    return value


class CompetitionCriterion(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=200)
    description: str = Field(default="", max_length=2_000)
    max_points: int = Field(ge=1, le=1_000)

    _normalize_name = field_validator("name", mode="before")(_normalize_text)
    _normalize_description = field_validator("description", mode="before")(_normalize_text)


class CompetitionCategoryCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=200)
    description: str = Field(default="", max_length=5_000)
    criteria: list[CompetitionCriterion] = Field(default_factory=list, max_length=20)
    visible_from: datetime | None = None
    submission_deadline: datetime

    _normalize_name = field_validator("name", mode="before")(_normalize_text)
    _normalize_description = field_validator("description", mode="before")(_normalize_text)

    @field_validator("visible_from", "submission_deadline")
    @classmethod
    def validate_timezone(cls, value: datetime | None) -> datetime | None:
        return _validate_timezone(value)


class CompetitionCategoryUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=5_000)
    criteria: list[CompetitionCriterion] | None = Field(default=None, max_length=20)
    visible_from: datetime | None = None
    submission_deadline: datetime | None = None

    _normalize_name = field_validator("name", mode="before")(_normalize_text)
    _normalize_description = field_validator("description", mode="before")(_normalize_text)

    @field_validator("visible_from", "submission_deadline")
    @classmethod
    def validate_timezone(cls, value: datetime | None) -> datetime | None:
        return _validate_timezone(value)

    @model_validator(mode="after")
    def validate_update(self) -> "CompetitionCategoryUpdate":
        if not self.model_fields_set:
            raise ValueError("At least one field must be provided")
        if any(getattr(self, field) is None for field in self.model_fields_set):
            raise ValueError("Category fields cannot be set to null")
        return self


class CompetitionCategoryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    public_id: uuid.UUID
    name: str
    description: str
    criteria: list[CompetitionCriterion]
    visible_from: datetime
    submission_deadline: datetime
    created_at: datetime
    updated_at: datetime


class CompetitionEntryUpsert(BaseModel):
    model_config = ConfigDict(extra="forbid")

    github_url: str = Field(min_length=1, max_length=500)

    @field_validator("github_url")
    @classmethod
    def validate_github_url(cls, value: str) -> str:
        value = value.strip()
        parsed = urlsplit(value)
        path_parts = [part for part in parsed.path.split("/") if part]
        if (
            parsed.scheme != "https"
            or parsed.hostname is None
            or parsed.hostname.lower() not in {"github.com", "www.github.com"}
            or len(path_parts) < 2
            or parsed.username is not None
            or parsed.password is not None
        ):
            raise ValueError("github_url must be a valid https://github.com URL")
        return urlunsplit(("https", "github.com", parsed.path.rstrip("/"), parsed.query, ""))


class CompetitionEntryUserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    public_id: uuid.UUID
    name: str


class CompetitionEntryTeamResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    public_id: uuid.UUID
    name: str


class CompetitionEntryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    public_id: uuid.UUID
    github_url: str
    team: CompetitionEntryTeamResponse
    submitted_by: CompetitionEntryUserResponse | None
    created_at: datetime
    updated_at: datetime

    @classmethod
    def from_entry(cls, entry: CompetitionEntry) -> "CompetitionEntryResponse":
        return cls(
            public_id=entry.public_id,
            github_url=entry.github_url,
            team=CompetitionEntryTeamResponse.model_validate(entry.team),
            submitted_by=(
                CompetitionEntryUserResponse.model_validate(entry.submitted_by)
                if entry.submitted_by is not None
                else None
            ),
            created_at=entry.created_at,
            updated_at=entry.updated_at,
        )


class CompetitionEntryListResponse(BaseModel):
    items: list[CompetitionEntryResponse]
    total: int
