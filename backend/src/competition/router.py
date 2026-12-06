import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Header, Response, status

from src.auth.dependencies import get_current_user, get_optional_current_user
from src.auth.models import User
from src.common.localization import normalize_language
from src.competition.dependencies import get_competition_service
from src.competition.schemas import (
    CompetitionCategoryCreate,
    CompetitionCategoryResponse,
    CompetitionCategoryUpdate,
    CompetitionEntryEvaluationResponse,
    CompetitionEntryEvaluationUpdate,
    CompetitionEntryListResponse,
    CompetitionEntryResponse,
    CompetitionEntryUpsert,
    CompetitionLeaderboardResponse,
    CompetitionVoteCreate,
    CompetitionVoteResponse,
)
from src.competition.service import CompetitionService

router = APIRouter(
    prefix="/api/hackathons/{hackathon_public_id}/competition-categories",
    tags=["competition"],
)


@router.get("", response_model=list[CompetitionCategoryResponse])
async def list_categories(
    hackathon_public_id: uuid.UUID,
    current_user: Annotated[User | None, Depends(get_optional_current_user)],
    service: Annotated[CompetitionService, Depends(get_competition_service)],
    accept_language: Annotated[str | None, Header(alias="Accept-Language")] = None,
) -> list[CompetitionCategoryResponse]:
    categories = await service.list_categories(hackathon_public_id, current_user)
    lang = normalize_language(accept_language or (current_user.language if current_user else None))
    return [CompetitionCategoryResponse.from_category(category, lang) for category in categories]


@router.post("", response_model=CompetitionCategoryResponse, status_code=status.HTTP_201_CREATED)
async def create_category(
    hackathon_public_id: uuid.UUID,
    data: CompetitionCategoryCreate,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[CompetitionService, Depends(get_competition_service)],
) -> CompetitionCategoryResponse:
    category = await service.create_category(hackathon_public_id, data, current_user)
    return CompetitionCategoryResponse.from_category(category, current_user.language)


@router.patch("/{category_public_id}", response_model=CompetitionCategoryResponse)
async def update_category(
    hackathon_public_id: uuid.UUID,
    category_public_id: uuid.UUID,
    data: CompetitionCategoryUpdate,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[CompetitionService, Depends(get_competition_service)],
) -> CompetitionCategoryResponse:
    category = await service.update_category(
        hackathon_public_id,
        category_public_id,
        data,
        current_user,
    )
    return CompetitionCategoryResponse.from_category(category, current_user.language)


@router.delete("/{category_public_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_category(
    hackathon_public_id: uuid.UUID,
    category_public_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[CompetitionService, Depends(get_competition_service)],
) -> Response:
    await service.delete_category(hackathon_public_id, category_public_id, current_user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{category_public_id}/entries", response_model=CompetitionEntryResponse)
async def upsert_entry(
    hackathon_public_id: uuid.UUID,
    category_public_id: uuid.UUID,
    data: CompetitionEntryUpsert,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[CompetitionService, Depends(get_competition_service)],
) -> CompetitionEntryResponse:
    entry = await service.upsert_entry(
        hackathon_public_id,
        category_public_id,
        data,
        current_user,
    )
    return CompetitionEntryResponse.from_entry(entry)


@router.get("/{category_public_id}/entries", response_model=CompetitionEntryListResponse)
async def list_entries(
    hackathon_public_id: uuid.UUID,
    category_public_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[CompetitionService, Depends(get_competition_service)],
) -> CompetitionEntryListResponse:
    entries, total = await service.list_entries(
        hackathon_public_id,
        category_public_id,
        current_user,
    )
    return CompetitionEntryListResponse(
        items=[CompetitionEntryResponse.from_entry(entry) for entry in entries],
        total=total,
    )


@router.get("/{category_public_id}/entries/mine", response_model=CompetitionEntryResponse)
async def get_own_entry(
    hackathon_public_id: uuid.UUID,
    category_public_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[CompetitionService, Depends(get_competition_service)],
) -> CompetitionEntryResponse:
    entry = await service.get_own_entry(
        hackathon_public_id,
        category_public_id,
        current_user,
    )
    return CompetitionEntryResponse.from_entry(entry)


@router.patch(
    "/{category_public_id}/entries/{entry_public_id}/evaluation",
    response_model=CompetitionEntryEvaluationResponse,
)
async def evaluate_entry(
    hackathon_public_id: uuid.UUID,
    category_public_id: uuid.UUID,
    entry_public_id: uuid.UUID,
    data: CompetitionEntryEvaluationUpdate,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[CompetitionService, Depends(get_competition_service)],
) -> CompetitionEntryEvaluationResponse:
    entry = await service.evaluate_entry(
        hackathon_public_id,
        category_public_id,
        entry_public_id,
        data,
        current_user,
    )
    return CompetitionEntryEvaluationResponse.model_validate(entry)


@router.get(
    "/{category_public_id}/leaderboard",
    response_model=CompetitionLeaderboardResponse,
)
async def category_leaderboard(
    hackathon_public_id: uuid.UUID,
    category_public_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[CompetitionService, Depends(get_competition_service)],
) -> CompetitionLeaderboardResponse:
    rows = await service.category_leaderboard(
        hackathon_public_id,
        category_public_id,
        current_user,
    )
    return CompetitionLeaderboardResponse(
        items=[
            {
                "rank": rank,
                "team_public_id": team_public_id,
                "team_name": team_name,
                "total_score": float(total_score),
            }
            for rank, (_entry_id, team_public_id, team_name, total_score) in enumerate(
                rows, start=1
            )
        ]
    )


@router.post(
    "/{category_public_id}/votes",
    response_model=CompetitionVoteResponse,
)
async def cast_vote(
    hackathon_public_id: uuid.UUID,
    category_public_id: uuid.UUID,
    data: CompetitionVoteCreate,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[CompetitionService, Depends(get_competition_service)],
) -> CompetitionVoteResponse:
    vote = await service.cast_vote(
        hackathon_public_id,
        category_public_id,
        data.entry_public_id,
        current_user,
    )
    return CompetitionVoteResponse.from_vote(vote)


@router.get(
    "/{category_public_id}/votes/mine",
    response_model=CompetitionVoteResponse,
)
async def get_own_vote(
    hackathon_public_id: uuid.UUID,
    category_public_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[CompetitionService, Depends(get_competition_service)],
) -> CompetitionVoteResponse:
    vote = await service.get_own_vote(
        hackathon_public_id,
        category_public_id,
        current_user,
    )
    return CompetitionVoteResponse.from_vote(vote)


@router.delete(
    "/{category_public_id}/votes/mine",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def retract_vote(
    hackathon_public_id: uuid.UUID,
    category_public_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[CompetitionService, Depends(get_competition_service)],
) -> Response:
    await service.retract_vote(hackathon_public_id, category_public_id, current_user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
