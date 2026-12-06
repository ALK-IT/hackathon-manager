import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Response, status

from src.articles.dependencies import get_article_service
from src.articles.schemas import (
    ArticleCreate,
    ArticleResponse,
    ArticleUpdate,
    ArticleWithAuthorResponse,
)
from src.articles.service import ArticleService
from src.auth.dependencies import get_current_user
from fastapi import Header

from src.auth.models import User
from src.common.localization import normalize_language

router = APIRouter(prefix="/api/hackathons/{hackathon_public_id}/articles", tags=["articles"])


@router.get("", response_model=list[ArticleWithAuthorResponse])
async def list_articles(
    hackathon_public_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[ArticleService, Depends(get_article_service)],
    accept_language: Annotated[str | None, Header(alias="Accept-Language")] = None,
) -> list[ArticleWithAuthorResponse]:
    articles = await service.list_articles(hackathon_public_id, current_user)
    lang = normalize_language(
        accept_language or getattr(current_user, "language", None)
    )
    return [
        ArticleWithAuthorResponse.from_article(article, lang)
        for article in articles
    ]


@router.post("", response_model=ArticleResponse, status_code=status.HTTP_201_CREATED)
async def create_article(
    hackathon_public_id: uuid.UUID,
    data: ArticleCreate,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[ArticleService, Depends(get_article_service)],
) -> ArticleResponse:
    return await service.create_article(hackathon_public_id, data, current_user)


@router.get("/{article_public_id}", response_model=ArticleWithAuthorResponse)
async def get_article(
    hackathon_public_id: uuid.UUID,
    article_public_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[ArticleService, Depends(get_article_service)],
    accept_language: Annotated[str | None, Header(alias="Accept-Language")] = None,
) -> ArticleWithAuthorResponse:
    article = await service.get_article(hackathon_public_id, article_public_id, current_user)
    lang = normalize_language(
        accept_language or getattr(current_user, "language", None)
    )
    return ArticleWithAuthorResponse.from_article(article, lang)


@router.patch("/{article_public_id}", response_model=ArticleResponse)
async def update_article(
    hackathon_public_id: uuid.UUID,
    article_public_id: uuid.UUID,
    data: ArticleUpdate,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[ArticleService, Depends(get_article_service)],
) -> ArticleResponse:
    return await service.update_article(hackathon_public_id, article_public_id, data, current_user)


@router.delete("/{article_public_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_article(
    hackathon_public_id: uuid.UUID,
    article_public_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[ArticleService, Depends(get_article_service)],
) -> Response:
    await service.delete_article(hackathon_public_id, article_public_id, current_user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
