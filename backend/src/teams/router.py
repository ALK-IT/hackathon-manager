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
    ManagerTeamRecruitingRequest,
    TeamApplicationCreate,
    TeamApplicationDecision,
    TeamApplicationListResponse,
    TeamApplicationResponse,
    TeamBoardResponse,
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


@router.get(
    "/hackathons/{hackathon_public_id}/teams/board",
    response_model=TeamBoardResponse,
)
async def get_team_board(
    hackathon_public_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[TeamService, Depends(get_teams_service)],
) -> TeamBoardResponse:
    entries = await service.list_board(hackathon_public_id, current_user)
    return TeamBoardResponse(
        items=[
            {
                "public_id": team.public_id,
                "name": team.name,
                "members": members,
                "max_team_size": team.hackathon.max_team_size,
                "free_seats": max(0, team.hackathon.max_team_size - members),
            }
            for team, members in entries
        ]
    )


@router.patch(
    "/hackathons/{hackathon_public_id}/teams/{team_public_id}/recruiting",
    response_model=TeamResponse,
)
async def manager_set_recruiting(
    hackathon_public_id: uuid.UUID,
    team_public_id: uuid.UUID,
    data: ManagerTeamRecruitingRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[TeamService, Depends(get_teams_service)],
) -> TeamResponse:
    team = await service.manager_set_recruiting(
        hackathon_public_id,
        team_public_id,
        data.recruiting,
        current_user,
    )
    return TeamResponse.model_validate(team)


@router.post(
    "/hackathons/{hackathon_public_id}/teams/{team_public_id}/applications",
    response_model=TeamApplicationResponse,
    status_code=status.HTTP_201_CREATED,
)
async def apply_to_team(
    hackathon_public_id: uuid.UUID,
    team_public_id: uuid.UUID,
    data: TeamApplicationCreate,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[TeamService, Depends(get_teams_service)],
) -> TeamApplicationResponse:
    application = await service.apply_to_team(
        hackathon_public_id,
        team_public_id,
        data.message,
        current_user,
    )
    return TeamApplicationResponse(
        public_id=application.public_id,
        user_public_id=current_user.public_id,
        name=current_user.name,
        email=current_user.email,
        status=application.status.value,
        message=application.message,
        created_at=application.created_at,
    )


@router.get(
    "/hackathons/{hackathon_public_id}/teams/{team_public_id}/applications",
    response_model=TeamApplicationListResponse,
)
async def list_team_applications(
    hackathon_public_id: uuid.UUID,
    team_public_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[TeamService, Depends(get_teams_service)],
) -> TeamApplicationListResponse:
    applications = await service.list_applications(
        hackathon_public_id,
        team_public_id,
        current_user,
    )
    return TeamApplicationListResponse(
        items=[
            TeamApplicationResponse(
                public_id=application.public_id,
                user_public_id=application.user.public_id,
                name=application.user.name,
                email=application.user.email,
                status=application.status.value,
                message=application.message,
                created_at=application.created_at,
            )
            for application in applications
        ]
    )


@router.delete(
    "/hackathons/{hackathon_public_id}/teams/{team_public_id}/applications/mine",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def withdraw_team_application(
    hackathon_public_id: uuid.UUID,
    team_public_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[TeamService, Depends(get_teams_service)],
) -> Response:
    await service.withdraw_application(hackathon_public_id, team_public_id, current_user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.patch(
    "/hackathons/{hackathon_public_id}/teams/{team_public_id}/applications/{application_public_id}",
    response_model=TeamApplicationResponse,
)
async def decide_team_application(
    hackathon_public_id: uuid.UUID,
    team_public_id: uuid.UUID,
    application_public_id: uuid.UUID,
    data: TeamApplicationDecision,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[TeamService, Depends(get_teams_service)],
) -> TeamApplicationResponse:
    application = await service.decide_application(
        hackathon_public_id,
        team_public_id,
        application_public_id,
        data.action == "accept",
        current_user,
    )
    return TeamApplicationResponse(
        public_id=application.public_id,
        user_public_id=application.user.public_id,
        name=application.user.name,
        email=application.user.email,
        status=application.status.value,
        message=application.message,
        created_at=application.created_at,
    )
