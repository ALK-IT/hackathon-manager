import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

SURVEY_QUESTION_TYPES = ("scale_1_5", "text")


class SurveyQuestion(BaseModel):
    model_config = ConfigDict(extra="forbid")

    question: str = Field(min_length=1, max_length=500)
    type: Literal["scale_1_5", "text"]
    required: bool = True


class SurveyCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str = Field(min_length=1, max_length=200)
    description: str = Field(default="", max_length=5_000)
    questions: list[SurveyQuestion] = Field(min_length=1, max_length=20)
    is_open: bool = False

    @field_validator("title")
    @classmethod
    def normalize_title(cls, value: str) -> str:
        return value.strip()


class SurveyUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=5_000)
    is_open: bool | None = None

    @field_validator("title")
    @classmethod
    def normalize_title(cls, value: str | None) -> str | None:
        return value.strip() if value is not None else value


class SurveyResponse(BaseModel):
    public_id: uuid.UUID
    title: str
    description: str
    questions: list[SurveyQuestion]
    is_open: bool
    responses_count: int = 0
    answered: bool = False
    created_at: datetime


class SurveyListResponse(BaseModel):
    items: list[SurveyResponse]


class SurveyAnswerSubmit(BaseModel):
    model_config = ConfigDict(extra="forbid")

    answer: int | str


class SurveySubmit(BaseModel):
    model_config = ConfigDict(extra="forbid")

    answers: list[SurveyAnswerSubmit] = Field(min_length=1, max_length=20)


class SurveyQuestionResult(BaseModel):
    question: str
    type: str
    average: float | None = None
    distribution: dict[str, int] | None = None
    texts: list[str] | None = None


class SurveyResults(BaseModel):
    survey_public_id: uuid.UUID
    title: str
    responses_count: int
    questions: list[SurveyQuestionResult]
