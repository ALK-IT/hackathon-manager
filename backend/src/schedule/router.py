import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Response, status

from src.auth.dependencies import get_current_user
from src.auth.models import User
from src.schedule.dependencies import get_schedule_service
from src.schedule.schemas import (
    ScheduleItemCreate,
    ScheduleItemResponse,
    ScheduleItemUpdate,
)
from src.schedule.service import ScheduleService

router = APIRouter(
    prefix="/api/hackathons/{hackathon_public_id}/schedule",
    tags=["schedule"],
)


@router.get("", response_model=list[ScheduleItemResponse])
async def list_schedule_items(
    hackathon_public_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[ScheduleService, Depends(get_schedule_service)],
) -> list[ScheduleItemResponse]:
    return await service.list_items(hackathon_public_id, current_user)


@router.post("", response_model=ScheduleItemResponse, status_code=status.HTTP_201_CREATED)
async def create_schedule_item(
    hackathon_public_id: uuid.UUID,
    data: ScheduleItemCreate,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[ScheduleService, Depends(get_schedule_service)],
) -> ScheduleItemResponse:
    return await service.create_item(hackathon_public_id, data, current_user)


@router.patch("/{item_public_id}", response_model=ScheduleItemResponse)
async def update_schedule_item(
    hackathon_public_id: uuid.UUID,
    item_public_id: uuid.UUID,
    data: ScheduleItemUpdate,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[ScheduleService, Depends(get_schedule_service)],
) -> ScheduleItemResponse:
    return await service.update_item(
        hackathon_public_id,
        item_public_id,
        data,
        current_user,
    )


@router.delete("/{item_public_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_schedule_item(
    hackathon_public_id: uuid.UUID,
    item_public_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[ScheduleService, Depends(get_schedule_service)],
) -> Response:
    await service.delete_item(hackathon_public_id, item_public_id, current_user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
