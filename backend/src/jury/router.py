import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Response, status

from src.auth.dependencies import get_current_user
from src.auth.models import User
from src.competition.schemas import CompetitionCategoryResponse
from src.hackathons.exceptions import HackathonNotFoundError
from src.hackathons.repository import HackathonRepository
from src.jury.exceptions import JurorNotFoundError
from src.jury.dependencies import get_jury_service
from src.jury.schemas import (
    JurorAssignmentCreate,
    JurorCreate,
    JurorListResponse,
    JurorResponse,
)
from src.jury.service import JuryService

router = APIRouter(
    prefix="/api/hackathons/{hackathon_public_id}/jury",
    tags=["jury"],
)


@router.get("", response_model=JurorListResponse)
async def list_jurors(
    hackathon_public_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[JuryService, Depends(get_jury_service)],
) -> JurorListResponse:
    jurors = await service.list_jurors(hackathon_public_id, current_user)
    return JurorListResponse(items=[JurorResponse.from_juror(juror) for juror in jurors])


@router.post("", response_model=JurorResponse, status_code=status.HTTP_201_CREATED)
async def create_juror(
    hackathon_public_id: uuid.UUID,
    data: JurorCreate,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[JuryService, Depends(get_jury_service)],
) -> JurorResponse:
    juror = await service.create_juror(hackathon_public_id, data, current_user)
    return JurorResponse.from_juror(juror)


@router.delete("/{juror_public_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_juror(
    hackathon_public_id: uuid.UUID,
    juror_public_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[JuryService, Depends(get_jury_service)],
) -> Response:
    await service.delete_juror(hackathon_public_id, juror_public_id, current_user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/{juror_public_id}/assignments",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def assign_category(
    hackathon_public_id: uuid.UUID,
    juror_public_id: uuid.UUID,
    data: JurorAssignmentCreate,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[JuryService, Depends(get_jury_service)],
) -> Response:
    await service.assign_category(hackathon_public_id, juror_public_id, data, current_user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.delete(
    "/{juror_public_id}/assignments/{category_public_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def unassign_category(
    hackathon_public_id: uuid.UUID,
    juror_public_id: uuid.UUID,
    category_public_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[JuryService, Depends(get_jury_service)],
) -> Response:
    await service.unassign_category(
        hackathon_public_id,
        juror_public_id,
        category_public_id,
        current_user,
    )
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/me/categories", response_model=list[CompetitionCategoryResponse])
async def list_my_categories(
    hackathon_public_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[JuryService, Depends(get_jury_service)],
) -> list[CompetitionCategoryResponse]:
    hackathon = await service.hackathon_repository.get_active_by_public_id(
        hackathon_public_id
    )
    if hackathon is None:
        raise HackathonNotFoundError()
    juror = await service.repository.get_juror_by_user(hackathon.id, current_user.id)
    if juror is None:
        raise JurorNotFoundError()
    categories = await service.repository.list_assigned_categories(
        hackathon.id,
        current_user.id,
    )
    return [CompetitionCategoryResponse.model_validate(category) for category in categories]
