import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Header, Response, status

from src.auth.dependencies import get_current_user, get_optional_current_user
from src.auth.models import User
from src.common.localization import normalize_language
from src.schedule.dependencies import get_schedule_service
from src.schedule.schemas import (
    ScheduleItemCreate,
    ScheduleItemResponse,
    ScheduleItemUpdate,
    ScheduleSignupListResponse,
    ScheduleSignupStatusResponse,
    ScheduleSignupUserResponse,
)
from src.schedule.service import ScheduleService

router = APIRouter(
    prefix="/api/hackathons/{hackathon_public_id}/schedule",
    tags=["schedule"],
)


@router.get("", response_model=list[ScheduleItemResponse])
async def list_schedule_items(
    hackathon_public_id: uuid.UUID,
    current_user: Annotated[User | None, Depends(get_optional_current_user)],
    service: Annotated[ScheduleService, Depends(get_schedule_service)],
    accept_language: Annotated[str | None, Header(alias="Accept-Language")] = None,
) -> list[ScheduleItemResponse]:
    items = await service.list_items(hackathon_public_id, current_user)
    lang = normalize_language(accept_language or (current_user.language if current_user else None))
    return [
        ScheduleItemResponse.from_item(item, getattr(item, "signups_count", 0), lang)
        for item in items
    ]


@router.post("", response_model=ScheduleItemResponse, status_code=status.HTTP_201_CREATED)
async def create_schedule_item(
    hackathon_public_id: uuid.UUID,
    data: ScheduleItemCreate,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[ScheduleService, Depends(get_schedule_service)],
) -> ScheduleItemResponse:
    item = await service.create_item(hackathon_public_id, data, current_user)
    return ScheduleItemResponse.from_item(item, 0, current_user.language)


@router.patch("/{item_public_id}", response_model=ScheduleItemResponse)
async def update_schedule_item(
    hackathon_public_id: uuid.UUID,
    item_public_id: uuid.UUID,
    data: ScheduleItemUpdate,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[ScheduleService, Depends(get_schedule_service)],
) -> ScheduleItemResponse:
    item = await service.update_item(
        hackathon_public_id,
        item_public_id,
        data,
        current_user,
    )
    return ScheduleItemResponse.from_item(item, 0, current_user.language)


@router.delete("/{item_public_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_schedule_item(
    hackathon_public_id: uuid.UUID,
    item_public_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[ScheduleService, Depends(get_schedule_service)],
) -> Response:
    await service.delete_item(hackathon_public_id, item_public_id, current_user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/schedule.ics")
async def export_schedule_ics(
    hackathon_public_id: uuid.UUID,
    current_user: Annotated[User | None, Depends(get_optional_current_user)],
    service: Annotated[ScheduleService, Depends(get_schedule_service)],
) -> Response:
    ics = await service.build_ics(hackathon_public_id)
    filename = f"schedule-{hackathon_public_id}.ics"
    return Response(
        content=ics,
        media_type="text/calendar; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.post(
    "/{item_public_id}/signup",
    response_model=ScheduleSignupStatusResponse,
    status_code=status.HTTP_201_CREATED,
)
async def signup_for_schedule_item(
    hackathon_public_id: uuid.UUID,
    item_public_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[ScheduleService, Depends(get_schedule_service)],
) -> ScheduleSignupStatusResponse:
    signup = await service.signup(hackathon_public_id, item_public_id, current_user)
    return ScheduleSignupStatusResponse(
        status=signup.status.value,
        position=signup.position,
    )


@router.delete(
    "/{item_public_id}/signup",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def cancel_schedule_signup(
    hackathon_public_id: uuid.UUID,
    item_public_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[ScheduleService, Depends(get_schedule_service)],
) -> Response:
    await service.cancel_signup(hackathon_public_id, item_public_id, current_user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get(
    "/{item_public_id}/signups",
    response_model=ScheduleSignupListResponse,
)
async def list_schedule_signups(
    hackathon_public_id: uuid.UUID,
    item_public_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[ScheduleService, Depends(get_schedule_service)],
) -> ScheduleSignupListResponse:
    signups = await service.list_signups(
        hackathon_public_id,
        item_public_id,
        current_user,
    )
    return ScheduleSignupListResponse(
        items=[
            ScheduleSignupUserResponse(
                public_id=signup.user.public_id,
                name=signup.user.name,
                email=signup.user.email,
                status=signup.status.value,
                position=signup.position,
            )
            for signup in signups
        ]
    )
