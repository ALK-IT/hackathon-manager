import uuid

from sqlalchemy.exc import SQLAlchemyError

from src.auth.models import User
from src.competition.repository import CompetitionRepository
from src.hackathons.access import can_manage_hackathon
from src.hackathons.exceptions import HackathonNotFoundError
from src.hackathons.models import Hackathon
from src.hackathons.repository import HackathonRepository
from src.jury.exceptions import (
    JurorAlreadyAssignedError,
    JurorPermissionDeniedError,
    JurorAssignmentExistsError,
    JurorAssignmentNotFoundError,
    JurorNotFoundError,
    JurorUserNotFoundError,
)
from src.jury.models import HackathonJuror, JurorAssignment
from src.jury.repository import JuryRepository
from src.jury.schemas import JurorCreate, JurorAssignmentCreate
from src.notifications.service import NotificationService


class JuryService:
    def __init__(
        self,
        repository: JuryRepository,
        hackathon_repository: HackathonRepository,
        competition_repository: CompetitionRepository,
        notification_service: NotificationService,
    ) -> None:
        self.repository = repository
        self.hackathon_repository = hackathon_repository
        self.competition_repository = competition_repository
        self.notification_service = notification_service

    async def list_jurors(
        self,
        hackathon_public_id: uuid.UUID,
        current_user: User,
    ) -> list[HackathonJuror]:
        hackathon = await self._get_managed_hackathon(hackathon_public_id, current_user)
        return await self.repository.list_jurors(hackathon.id)

    async def create_juror(
        self,
        hackathon_public_id: uuid.UUID,
        data: JurorCreate,
        current_user: User,
    ) -> HackathonJuror:
        hackathon = await self._get_managed_hackathon(hackathon_public_id, current_user)
        invited_user = await self.repository.get_user_by_email(data.email.lower())
        if invited_user is None:
            raise JurorUserNotFoundError()
        if await self.repository.get_juror_by_user(hackathon.id, invited_user.id) is not None:
            raise JurorAlreadyAssignedError()
        juror = HackathonJuror(
            hackathon_id=hackathon.id,
            user_id=invited_user.id,
        )
        try:
            await self.repository.add(juror)
            await self.notification_service.notify_juror_invited(
                user_id=invited_user.id,
                hackathon_name=hackathon.name,
                hackathon_public_id=hackathon.public_id,
            )
            await self.repository.commit()
        except SQLAlchemyError:
            await self.repository.rollback()
            raise
        return await self.repository.get_juror_by_public_id(
            juror.public_id,
            hackathon_public_id,
        )  # type: ignore[return-value]

    async def delete_juror(
        self,
        hackathon_public_id: uuid.UUID,
        juror_public_id: uuid.UUID,
        current_user: User,
    ) -> None:
        await self._get_managed_hackathon(hackathon_public_id, current_user)
        juror = await self._get_juror(juror_public_id, hackathon_public_id)
        try:
            await self.repository.delete(juror)
            await self.repository.commit()
        except SQLAlchemyError:
            await self.repository.rollback()
            raise

    async def assign_category(
        self,
        hackathon_public_id: uuid.UUID,
        juror_public_id: uuid.UUID,
        data: JurorAssignmentCreate,
        current_user: User,
    ) -> JurorAssignment:
        hackathon = await self._get_managed_hackathon(hackathon_public_id, current_user)
        juror = await self._get_juror(juror_public_id, hackathon_public_id)
        category = await self.competition_repository.get_category_by_public_id_and_hackathon(
            data.category_public_id,
            hackathon_public_id,
        )
        if category is None:
            raise JurorAssignmentNotFoundError()
        if await self.repository.get_assignment(juror.id, category.id) is not None:
            raise JurorAssignmentExistsError()
        assignment = JurorAssignment(
            juror_id=juror.id,
            category_id=category.id,
        )
        try:
            await self.repository.add(assignment)
            await self.repository.commit()
            return assignment
        except SQLAlchemyError:
            await self.repository.rollback()
            raise

    async def unassign_category(
        self,
        hackathon_public_id: uuid.UUID,
        juror_public_id: uuid.UUID,
        category_public_id: uuid.UUID,
        current_user: User,
    ) -> None:
        await self._get_managed_hackathon(hackathon_public_id, current_user)
        juror = await self._get_juror(juror_public_id, hackathon_public_id)
        category = await self.competition_repository.get_category_by_public_id_and_hackathon(
            category_public_id,
            hackathon_public_id,
        )
        if category is None:
            raise JurorAssignmentNotFoundError()
        assignment = await self.repository.get_assignment(juror.id, category.id)
        if assignment is None:
            raise JurorAssignmentNotFoundError()
        try:
            await self.repository.delete(assignment)
            await self.repository.commit()
        except SQLAlchemyError:
            await self.repository.rollback()
            raise

    async def is_juror_for_category(
        self,
        hackathon_id: int,
        user_id: int,
        category_id: int,
    ) -> bool:
        return await self.repository.is_assigned_to_category(
            hackathon_id,
            user_id,
            category_id,
        )

    async def _get_managed_hackathon(
        self,
        hackathon_public_id: uuid.UUID,
        current_user: User,
    ) -> Hackathon:
        hackathon = await self.hackathon_repository.get_active_by_public_id(
            hackathon_public_id
        )
        if hackathon is None:
            raise HackathonNotFoundError()
        if not can_manage_hackathon(hackathon, current_user):
            raise JurorPermissionDeniedError()
        return hackathon

    async def _get_juror(
        self,
        juror_public_id: uuid.UUID,
        hackathon_public_id: uuid.UUID,
    ) -> HackathonJuror:
        juror = await self.repository.get_juror_by_public_id(
            juror_public_id,
            hackathon_public_id,
        )
        if juror is None:
            raise JurorNotFoundError()
        return juror
