import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from src.common.localization import resolve_localized
from src.schedule.models import SCHEDULE_KINDS


def _normalize_text(value: object) -> object:
    if isinstance(value, str):
        return value.strip()
    return value


def _validate_timezone(value: datetime | None) -> datetime | None:
    if value is not None and (value.tzinfo is None or value.utcoffset() is None):
        raise ValueError("Datetime must include a timezone")
    return value


class ScheduleItemCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str = Field(min_length=1, max_length=200)
    description: str = Field(default="", max_length=5_000)
    title_en: str | None = Field(default=None, max_length=200)
    description_en: str | None = Field(default=None, max_length=5_000)
    starts_at: datetime
    ends_at: datetime
    location: str | None = Field(default=None, max_length=200)
    kind: str = "other"
    capacity: int | None = Field(default=None, ge=1)
    registration_opens: bool = True

    _normalize_title = field_validator("title", mode="before")(_normalize_text)
    _normalize_description = field_validator("description", mode="before")(_normalize_text)

    @field_validator("starts_at", "ends_at")
    @classmethod
    def validate_timezone(cls, value: datetime | None) -> datetime | None:
        return _validate_timezone(value)

    @field_validator("kind")
    @classmethod
    def validate_kind(cls, value: str) -> str:
        if value not in SCHEDULE_KINDS:
            raise ValueError(f"kind must be one of {list(SCHEDULE_KINDS)}")
        return value

    @model_validator(mode="after")
    def validate_range(self) -> "ScheduleItemCreate":
        if self.ends_at <= self.starts_at:
            raise ValueError("ends_at must be later than starts_at")
        return self


class ScheduleItemUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=5_000)
    title_en: str | None = Field(default=None, max_length=200)
    description_en: str | None = Field(default=None, max_length=5_000)
    starts_at: datetime | None = None
    ends_at: datetime | None = None
    location: str | None = Field(default=None, max_length=200)
    kind: str | None = None
    capacity: int | None = Field(default=None, ge=1)
    registration_opens: bool | None = None

    _normalize_title = field_validator("title", mode="before")(_normalize_text)
    _normalize_description = field_validator("description", mode="before")(_normalize_text)

    @field_validator("starts_at", "ends_at")
    @classmethod
    def validate_timezone(cls, value: datetime | None) -> datetime | None:
        return _validate_timezone(value)

    @field_validator("kind")
    @classmethod
    def validate_kind(cls, value: str | None) -> str | None:
        if value is not None and value not in SCHEDULE_KINDS:
            raise ValueError(f"kind must be one of {list(SCHEDULE_KINDS)}")
        return value

    @model_validator(mode="after")
    def validate_update(self) -> "ScheduleItemUpdate":
        if not self.model_fields_set:
            raise ValueError("At least one field must be provided")
        if any(getattr(self, field) is None for field in self.model_fields_set):
            raise ValueError("Schedule item fields cannot be set to null")
        if (
            self.starts_at is not None
            and self.ends_at is not None
            and self.ends_at <= self.starts_at
        ):
            raise ValueError("ends_at must be later than starts_at")
        return self


class ScheduleItemResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    public_id: uuid.UUID
    title: str
    description: str
    title_en: str | None = None
    description_en: str | None = None
    starts_at: datetime
    ends_at: datetime
    location: str | None
    kind: str
    capacity: int | None
    registration_opens: bool
    signups_count: int = 0
    created_at: datetime
    updated_at: datetime

    @classmethod
    def from_item(cls, item, signups_count: int = 0, lang: str = "pl") -> "ScheduleItemResponse":
        return cls(
            public_id=item.public_id,
            title=resolve_localized(item.title_i18n, item.title, lang),
            description=resolve_localized(item.description_i18n, item.description, lang),
            title_en=item.title_i18n.get("en"),
            description_en=item.description_i18n.get("en"),
            starts_at=item.starts_at,
            ends_at=item.ends_at,
            location=item.location,
            kind=item.kind,
            capacity=item.capacity,
            registration_opens=item.registration_opens,
            signups_count=signups_count,
            created_at=item.created_at,
            updated_at=item.updated_at,
        )


class ScheduleSignupUserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    public_id: uuid.UUID
    name: str
    email: str
    status: str = "signed_up"
    position: int | None = None


class ScheduleSignupListResponse(BaseModel):
    items: list[ScheduleSignupUserResponse]


class ScheduleSignupStatusResponse(BaseModel):
    status: str
    position: int | None = None
