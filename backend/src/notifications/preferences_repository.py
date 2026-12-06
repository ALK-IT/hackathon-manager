import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from src.notifications.preferences_models import NotificationPreference


class NotificationPreferenceRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def list_for_user(self, user_id: int) -> list[NotificationPreference]:
        result = await self.session.scalars(
            select(NotificationPreference).where(
                NotificationPreference.user_id == user_id
            )
        )
        return list(result.all())

    async def upsert(
        self,
        user_id: int,
        kind: str,
        *,
        in_app: bool,
        email: bool,
    ) -> NotificationPreference:
        preference = await self.session.scalar(
            select(NotificationPreference).where(
                NotificationPreference.user_id == user_id,
                NotificationPreference.kind == kind,
            )
        )
        if preference is None:
            preference = NotificationPreference(
                user_id=user_id,
                kind=kind,
                in_app=in_app,
                email=email,
            )
            self.session.add(preference)
        else:
            preference.in_app = in_app
            preference.email = email
        await self.session.flush()
        return preference

    async def filter_allowed_user_ids(
        self,
        user_ids: list[int],
        kind: str,
        *,
        channel: str,
    ) -> list[int]:
        if not user_ids:
            return []
        preferences = await self.session.scalars(
            select(NotificationPreference).where(
                NotificationPreference.user_id.in_(user_ids),
                NotificationPreference.kind == kind,
            )
        )
        disabled = {
            preference.user_id
            for preference in preferences
            if (
                (channel == "in_app" and not preference.in_app)
                or (channel == "email" and not preference.email)
            )
        }
        return [user_id for user_id in user_ids if user_id not in disabled]

    async def commit(self) -> None:
        await self.session.commit()

    async def rollback(self) -> None:
        await self.session.rollback()
