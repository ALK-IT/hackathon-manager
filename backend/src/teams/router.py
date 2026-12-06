import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Query, Response, status

from src.auth.dependencies import get_current_user
from src.auth.models import User
from src.registration.dependencies import get_registration_service
from src.registration.schema import RegistrationCreate, RegistrationResponse
from src.registration.service import RegistrationService
from src.teams.dependencies import get_teams_service
from src.teams.schemas import (
    ManagerTeamNameRequest,
    TeamDetailResponse,
    TeamListResponse,
    TeamMemberMoveRequest,
    TeamResponse,
)
from src.teams.service import TeamService

router = APIRouter(prefix="/api", tags=["teams"])


@router.post(
    "/hackathons/{hackathon_public_id}/registrations",
    status_code=status.HTTP_201_CREATED,
    response_model=RegistrationResponse,
)
async def create_registration(
    hackathon_public_id: uuid.UUID,
    data: RegistrationCreate,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[RegistrationService, Depends(get_registration_service)],
) -> RegistrationResponse:
    """Create an individual registration or create/join its team.

    The established URL remains unchanged for frontend compatibility. Team
    orchestration now has a dedicated router and OpenAPI tag.
    """
    return await service.create_registration(
        data=data,
        hackathon_public_id=hackathon_public_id,
        current_user=current_user,
    )


@router.get(
    "/hackathons/{hackathon_public_id}/teams",
    response_model=TeamListResponse,
    status_code=status.HTTP_200_OK,
)
async def get_all_teams(
    hackathon_public_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[TeamService, Depends(get_teams_service)],
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> TeamListResponse:
    result, total = await service.get_all_teams(
        hackathon_public_id,
        current_user,
        limit=limit,
        offset=offset,
    )
    return TeamListResponse(
        items=[TeamDetailResponse.from_team(team) for team in result],
        total=total,
        limit=limit,
        offset=offset,
    )


@router.post(
    "/hackathons/{hackathon_public_id}/teams",
    response_model=TeamResponse,
    status_code=status.HTTP_201_CREATED,
)
async def manager_create_team(
    hackathon_public_id: uuid.UUID,
    data: ManagerTeamNameRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[TeamService, Depends(get_teams_service)],
) -> TeamResponse:
    team = await service.manager_create_team(
        hackathon_public_id,
        data.name,
        current_user,
    )
    return TeamResponse.model_validate(team)


@router.patch(
    "/hackathons/{hackathon_public_id}/teams/{team_public_id}",
    response_model=TeamResponse,
)
async def manager_rename_team(
    hackathon_public_id: uuid.UUID,
    team_public_id: uuid.UUID,
    data: ManagerTeamNameRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[TeamService, Depends(get_teams_service)],
) -> TeamResponse:
    team = await service.manager_rename_team(
        hackathon_public_id,
        team_public_id,
        data.name,
        current_user,
    )
    return TeamResponse.model_validate(team)


@router.delete(
    "/hackathons/{hackathon_public_id}/teams/{team_public_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def manager_delete_team(
    hackathon_public_id: uuid.UUID,
    team_public_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[TeamService, Depends(get_teams_service)],
) -> Response:
    await service.manager_delete_team(hackathon_public_id, team_public_id, current_user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/hackathons/{hackathon_public_id}/teams/{team_public_id}/members",
    response_model=TeamDetailResponse,
)
async def manager_move_member(
    hackathon_public_id: uuid.UUID,
    team_public_id: uuid.UUID,
    data: TeamMemberMoveRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[TeamService, Depends(get_teams_service)],
) -> TeamDetailResponse:
    team = await service.manager_move_member(
        hackathon_public_id,
        team_public_id,
        data.registration_public_id,
        current_user,
    )
    refreshed = await service.get_team_detail(team.public_id)
    return TeamDetailResponse.from_team(refreshed)


@router.delete(
    "/hackathons/{hackathon_public_id}/teams/{team_public_id}/members/{registration_public_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def manager_detach_member(
    hackathon_public_id: uuid.UUID,
    team_public_id: uuid.UUID,
    registration_public_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[TeamService, Depends(get_teams_service)],
) -> Response:
    await service.manager_detach_member(
        hackathon_public_id,
        team_public_id,
        registration_public_id,
        current_user,
    )
    return Response(status_code=status.HTTP_204_NO_CONTENT)
