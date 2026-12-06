import uuid
from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from src.auth.dependencies import get_current_user
from src.auth.models import User
from src.database import get_session
from src.notifications.preferences_repository import (
    NotificationPreferenceRepository,
)
from src.notifications.preferences_schemas import (
    NotificationPreferencesResponse,
    NotificationPreferencesUpdate,
)

preferences_router = APIRouter(prefix="/api/me", tags=["notifications"])


@preferences_router.get(
    "/notification-preferences",
    response_model=NotificationPreferencesResponse,
)
async def get_notification_preferences(
    current_user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> NotificationPreferencesResponse:
    repository = NotificationPreferenceRepository(session)
    preferences = await repository.list_for_user(current_user.id)
    return NotificationPreferencesResponse.from_preferences(preferences)


@preferences_router.patch(
    "/notification-preferences",
    response_model=NotificationPreferencesResponse,
)
async def update_notification_preferences(
    data: NotificationPreferencesUpdate,
    current_user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> NotificationPreferencesResponse:
    repository = NotificationPreferenceRepository(session)
    try:
        for item in data.preferences:
            await repository.upsert(
                current_user.id,
                item.kind,
                in_app=item.in_app,
                email=item.email,
            )
        await repository.commit()
    except Exception:
        await repository.rollback()
        raise
    preferences = await repository.list_for_user(current_user.id)
    return NotificationPreferencesResponse.from_preferences(preferences)
