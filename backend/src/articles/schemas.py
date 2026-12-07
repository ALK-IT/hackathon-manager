import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from src.articles.models import Article
from src.common.localization import resolve_localized


def _normalize_text(value: object) -> object:
    if isinstance(value, str):
        return value.strip()
    return value


class ArticleCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str = Field(min_length=1, max_length=200)
    content: str = Field(min_length=1, max_length=20_000)
    title_en: str | None = Field(default=None, max_length=200)
    content_en: str | None = Field(default=None, max_length=20_000)
    is_published: bool = False
    is_announcement: bool = False

    _normalize_title = field_validator("title", mode="before")(_normalize_text)
    _normalize_content = field_validator("content", mode="before")(_normalize_text)


class ArticleUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str | None = Field(default=None, min_length=1, max_length=200)
    content: str | None = Field(default=None, min_length=1, max_length=20_000)
    title_en: str | None = Field(default=None, max_length=200)
    content_en: str | None = Field(default=None, max_length=20_000)
    is_published: bool | None = None
    is_announcement: bool | None = None

    _normalize_title = field_validator("title", mode="before")(_normalize_text)
    _normalize_content = field_validator("content", mode="before")(_normalize_text)

    @model_validator(mode="after")
    def validate_update(self) -> "ArticleUpdate":
        if not self.model_fields_set:
            raise ValueError("At least one field must be provided")
        if any(getattr(self, field) is None for field in self.model_fields_set):
            raise ValueError("Article fields cannot be set to null")
        return self


class ArticleResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    public_id: uuid.UUID
    title: str
    content: str
    title_en: str | None = None
    content_en: str | None = None
    is_published: bool
    is_announcement: bool = False
    published_at: datetime | None
    created_at: datetime
    updated_at: datetime


class ArticleAuthorResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    public_id: uuid.UUID
    name: str


class ArticleWithAuthorResponse(ArticleResponse):
    author: ArticleAuthorResponse | None

    @classmethod
    def from_article(cls, article: Article, lang: str = "pl") -> "ArticleWithAuthorResponse":
        return cls(
            public_id=article.public_id,
            title=resolve_localized(article.title_i18n, article.title, lang),
            content=resolve_localized(article.content_i18n, article.content, lang),
            title_en=article.title_i18n.get("en"),
            content_en=article.content_i18n.get("en"),
            is_published=article.is_published,
            is_announcement=article.is_announcement,
            published_at=article.published_at,
            created_at=article.created_at,
            updated_at=article.updated_at,
            author=(
                ArticleAuthorResponse.model_validate(article.author)
                if article.author is not None
                else None
            ),
        )
