import uuid
from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from src.auth.schemas import SimpleUserRead
from src.teams.models import Team


class TeamCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    action: Literal["create"]
    name: str = Field(min_length=1, max_length=200)

    @field_validator("name", mode="before")
    @classmethod
    def validate_name(cls, value: object) -> object:
        if isinstance(value, str):
            return value.strip()
        return value


class TeamChangeRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    join_code: str = Field(min_length=8, max_length=8)

    @field_validator("join_code", mode="before")
    @classmethod
    def validate_join_code(cls, value: object) -> object:
        if isinstance(value, str):
            return value.strip().upper()
        return value


class TeamJoinRequest(TeamChangeRequest):
    action: Literal["join"]


TeamSelection = Annotated[TeamCreateRequest | TeamJoinRequest, Field(discriminator="action")]


class TeamResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    public_id: uuid.UUID
    name: str
    join_code: str
    recruiting: bool = False


class TeamDetailResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    public_id: uuid.UUID
    name: str
    participants: list[SimpleUserRead]

    @classmethod
    def from_team(cls, team: Team) -> "TeamDetailResponse":
        return cls(
            public_id=team.public_id,
            name=team.name,
            participants=[
                SimpleUserRead.model_validate(registration.user)
                for registration in team.registrations
            ],
        )


class TeamListResponse(BaseModel):
    items: list[TeamDetailResponse]
    total: int
    limit: int
    offset: int


class TeamMemberMoveRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    registration_public_id: uuid.UUID


class ManagerTeamNameRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=200)

    @field_validator("name", mode="before")
    @classmethod
    def validate_name(cls, value: object) -> object:
        if isinstance(value, str):
            return value.strip()
        return value


class TeamBoardEntry(BaseModel):
    public_id: uuid.UUID
    name: str
    members: int
    max_team_size: int
    free_seats: int


class TeamBoardResponse(BaseModel):
    items: list[TeamBoardEntry]


class TeamApplicationCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    message: str | None = Field(default=None, max_length=500)


class TeamApplicationResponse(BaseModel):
    public_id: uuid.UUID
    user_public_id: uuid.UUID
    name: str
    email: str
    status: str
    message: str | None
    created_at: datetime


class TeamApplicationListResponse(BaseModel):
    items: list[TeamApplicationResponse]


class TeamApplicationDecision(BaseModel):
    model_config = ConfigDict(extra="forbid")

    action: Literal["accept", "decline"]


class ManagerTeamRecruitingRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    recruiting: bool
