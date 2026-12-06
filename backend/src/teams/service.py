import uuid
from datetime import UTC, datetime

from sqlalchemy.exc import IntegrityError, SQLAlchemyError

from src.auth.models import User
from src.common.sqlalchemy import get_integrity_error_constraint
from src.hackathons.access import can_manage_hackathon
from src.hackathons.exceptions import HackathonNotFoundError
from src.hackathons.models import Hackathon
from src.hackathons.repository import HackathonRepository
from src.notifications.service import NotificationService
from src.registration.exceptions import RegistrationNotFoundError
from src.registration.models import RegistrationStatus
from src.registration.repository import RegistrationRepository
from src.teams.exceptions import (
    TeamApplicationClosedError,
    TeamApplicationExistsError,
    TeamApplicationNotFoundError,
    TeamNotRecruitingError,
    TeamChangeLockedError,
    TeamDeletionBlockedError,
    TeamFullError,
    TeamJoinCodeGenerationError,
    TeamMemberMismatchError,
    TeamNameAlreadyExistsError,
    TeamNotFoundError,
    TeamPermissionDeniedError,
    TeamsDisabledError,
)
from src.teams.models import Team, TeamApplication, TeamApplicationStatus
from src.teams.repository import TeamRepository
from src.teams.schemas import TeamCreateRequest, TeamJoinRequest, TeamSelection
from src.teams.utils import generate_join_code

JOIN_CODE_GENERATION_ATTEMPTS = 5
JOIN_CODE_CONSTRAINTS = {"teams_join_code_key", "uq_team_join_code"}


class TeamService:
    def __init__(
        self,
        repository: TeamRepository,
        hackathon_repository: HackathonRepository,
        registration_repository: RegistrationRepository | None = None,
        notification_service: NotificationService | None = None,
    ) -> None:
        self.repository = repository
        self.hackathon_repository = hackathon_repository
        self.registration_repository = registration_repository
        self.notification_service = notification_service

    async def _commit(self) -> None:
        await self.repository.commit()

    async def _rollback(self) -> None:
        await self.repository.rollback()

    async def create_team(self, request: TeamCreateRequest, hackathon: Hackathon) -> Team:
        self._ensure_teams_enabled(hackathon)
        for attempt in range(JOIN_CODE_GENERATION_ATTEMPTS):
            team = Team(
                name=request.name,
                hackathon_id=hackathon.id,
                join_code=generate_join_code(),
            )
            try:
                await self.repository.create(team)
                return team
            except IntegrityError as error:
                constraint = get_integrity_error_constraint(error)
                if constraint == "uq_team_hackathon_name":
                    raise TeamNameAlreadyExistsError() from error
                if constraint not in JOIN_CODE_CONSTRAINTS:
                    raise
                if attempt == JOIN_CODE_GENERATION_ATTEMPTS - 1:
                    raise TeamJoinCodeGenerationError() from error

        raise TeamJoinCodeGenerationError

    async def join_team(self, request: TeamJoinRequest, hackathon: Hackathon) -> Team:
        self._ensure_teams_enabled(hackathon)
        team = await self.repository.get_by_join_code_for_update(
            request.join_code,
            hackathon.id,
        )
        if team is None:
            raise TeamNotFoundError()
        member_count = await self.repository.count_active_members(team.id)
        if member_count >= hackathon.max_team_size:
            raise TeamFullError()
        return team

    async def prepare_team_change(
        self, join_code: str, old_team_id: int | None, hackathon: Hackathon
    ) -> Team:
        self._ensure_teams_enabled(hackathon)
        target = await self.repository.get_by_join_code(join_code, hackathon.id)
        if target is None:
            raise TeamNotFoundError()
        ids = [target.id] if old_team_id is None else [old_team_id, target.id]
        locked = await self.repository.lock_teams(ids)
        target = next((team for team in locked if team.join_code == join_code), None)
        if target is None:
            raise TeamNotFoundError()
        if (
            target.id != old_team_id
            and await self.repository.count_active_members(target.id) >= hackathon.max_team_size
        ):
            raise TeamFullError()
        return target

    async def delete_empty_team_without_history(self, team_id: int) -> None:
        if not await self.repository.has_history(team_id):
            await self.delete_if_empty(team_id)

    async def ensure_member_can_be_activated(
        self,
        team_id: int,
        max_team_size: int,
    ) -> None:
        team = await self.repository.get_by_id_for_update(team_id)
        if team is None:
            raise TeamNotFoundError()
        if await self.repository.count_active_members(team_id) >= max_team_size:
            raise TeamFullError()

    async def delete_if_empty(self, team_id: int) -> None:
        team = await self.repository.get_by_id_for_update(team_id)
        if team is None:
            return
        if await self.repository.count_registrations(team_id) == 0:
            await self.repository.delete(team)

    async def resolve_team(
        self, selection: TeamSelection | None, hackathon: Hackathon
    ) -> Team | None:
        if selection is None:
            return None
        if isinstance(selection, TeamCreateRequest):
            return await self.create_team(selection, hackathon)
        elif isinstance(selection, TeamJoinRequest):
            return await self.join_team(selection, hackathon)
        return None

    async def list_accepted_users(self, team_id: int) -> list[User]:
        return await self.repository.get_members(team_id)

    async def get_all_teams(
        self,
        hackathon_public_id: uuid.UUID,
        user: User,
        *,
        limit: int = 50,
        offset: int = 0,
    ) -> tuple[list[Team], int]:
        hackathon = await self.hackathon_repository.get_active_by_public_id(hackathon_public_id)
        if hackathon is None:
            raise HackathonNotFoundError()
        if not can_manage_hackathon(hackathon, user):
            raise TeamPermissionDeniedError()
        return await self.repository.get_teams(hackathon.id, limit=limit, offset=offset)

    async def get_team_detail(self, team_public_id: uuid.UUID) -> Team:
        team = await self.repository.get_team_by_public_id(team_public_id)
        if team is None:
            raise TeamNotFoundError()
        return team

    async def manager_create_team(
        self,
        hackathon_public_id: uuid.UUID,
        name: str,
        current_user: User,
    ) -> Team:
        hackathon = await self._get_managed_hackathon(hackathon_public_id, current_user)
        team = await self.create_team(TeamCreateRequest(action="create", name=name), hackathon)
        await self._commit()
        return team

    async def manager_rename_team(
        self,
        hackathon_public_id: uuid.UUID,
        team_public_id: uuid.UUID,
        name: str,
        current_user: User,
    ) -> Team:
        hackathon = await self._get_managed_hackathon(hackathon_public_id, current_user)
        self._ensure_teams_enabled(hackathon)
        team = await self._get_team_for_update(team_public_id, hackathon.id)
        if team.name == name:
            return team
        if await self.repository.name_taken(hackathon.id, name):
            raise TeamNameAlreadyExistsError()
        team.name = name
        try:
            await self._commit()
        except SQLAlchemyError:
            await self._rollback()
            raise
        return team

    async def manager_delete_team(
        self,
        hackathon_public_id: uuid.UUID,
        team_public_id: uuid.UUID,
        current_user: User,
    ) -> None:
        hackathon = await self._get_managed_hackathon(hackathon_public_id, current_user)
        team = await self._get_team_for_update(team_public_id, hackathon.id)
        if await self.repository.count_registrations(team.id) > 0:
            raise TeamDeletionBlockedError()
        if await self.repository.has_history(team.id):
            raise TeamDeletionBlockedError()
        try:
            await self.repository.delete(team)
            await self._commit()
        except SQLAlchemyError:
            await self._rollback()
            raise

    async def manager_move_member(
        self,
        hackathon_public_id: uuid.UUID,
        team_public_id: uuid.UUID,
        registration_public_id: uuid.UUID,
        current_user: User,
    ) -> Team:
        hackathon = await self._get_managed_hackathon(hackathon_public_id, current_user)
        self._ensure_teams_enabled(hackathon)
        if datetime.now(UTC) >= hackathon.end_date:
            raise TeamChangeLockedError()
        target = await self._get_team_for_update(team_public_id, hackathon.id)
        registration = await self.registration_repository.get_active_by_public_id(
            registration_public_id
        )
        if registration is None or registration.hackathon_id != hackathon.id:
            raise RegistrationNotFoundError()
        if registration.status is not RegistrationStatus.ACCEPTED:
            raise TeamMemberMismatchError()
        old_team_id = registration.team_id
        locked_ids = [old_team_id, target.id] if old_team_id is not None else [target.id]
        locked_ids = sorted(set(locked_ids))
        await self.repository.lock_teams(locked_ids)
        if (
            target.id != old_team_id
            and await self.repository.count_active_members(target.id) >= hackathon.max_team_size
        ):
            raise TeamFullError()
        if old_team_id is not None and old_team_id != target.id:
            await self.delete_empty_team_without_history(old_team_id)
        registration.team_id = target.id
        if self.notification_service is not None:
            await self.notification_service.notify_team_changed(
                user_id=registration.user_id,
                hackathon_name=hackathon.name,
                hackathon_public_id=hackathon.public_id,
                team_name=target.name,
            )
        try:
            await self._commit()
        except SQLAlchemyError:
            await self._rollback()
            raise
        return target

    async def manager_detach_member(
        self,
        hackathon_public_id: uuid.UUID,
        team_public_id: uuid.UUID,
        registration_public_id: uuid.UUID,
        current_user: User,
    ) -> None:
        hackathon = await self._get_managed_hackathon(hackathon_public_id, current_user)
        team = await self._get_team_for_update(team_public_id, hackathon.id)
        registration = await self.registration_repository.get_active_by_public_id(
            registration_public_id
        )
        if registration is None or registration.hackathon_id != hackathon.id:
            raise RegistrationNotFoundError()
        if registration.team_id != team.id:
            raise TeamMemberMismatchError()
        registration.team_id = None
        try:
            await self._commit()
        except SQLAlchemyError:
            await self._rollback()
            raise

    async def _get_managed_hackathon(
        self,
        hackathon_public_id: uuid.UUID,
        current_user: User,
    ) -> Hackathon:
        hackathon = await self.hackathon_repository.get_active_by_public_id(hackathon_public_id)
        if hackathon is None:
            raise HackathonNotFoundError()
        if not can_manage_hackathon(hackathon, current_user):
            raise TeamPermissionDeniedError()
        return hackathon

    async def _get_team_for_update(
        self,
        team_public_id: uuid.UUID,
        hackathon_id: int,
    ) -> Team:
        team = await self.repository.get_team_by_public_id_for_update(
            team_public_id,
            hackathon_id,
        )
        if team is None:
            raise TeamNotFoundError()
        return team

    @staticmethod
    def _ensure_teams_enabled(hackathon: Hackathon) -> None:
        if not hackathon.teams_enabled:
            raise TeamsDisabledError()

    async def list_board(
        self,
        hackathon_public_id: uuid.UUID,
        current_user: User,
    ) -> list[tuple[Team, int]]:
        hackathon = await self._get_hackathon(hackathon_public_id)
        self._ensure_teams_enabled(hackathon)
        return await self.repository.list_recruiting_with_counts(hackathon.id)

    async def manager_set_recruiting(
        self,
        hackathon_public_id: uuid.UUID,
        team_public_id: uuid.UUID,
        recruiting: bool,
        current_user: User,
    ) -> Team:
        hackathon = await self._get_managed_hackathon(hackathon_public_id, current_user)
        team = await self._get_team(team_public_id, hackathon.id)
        team.recruiting = recruiting
        try:
            await self._commit()
        except SQLAlchemyError:
            await self._rollback()
            raise
        return team

    async def apply_to_team(
        self,
        hackathon_public_id: uuid.UUID,
        team_public_id: uuid.UUID,
        message: str | None,
        current_user: User,
    ) -> TeamApplication:
        hackathon = await self._get_hackathon(hackathon_public_id)
        self._ensure_teams_enabled(hackathon)
        if datetime.now(UTC) >= hackathon.end_date:
            raise TeamChangeLockedError()
        team = await self._get_team(team_public_id, hackathon.id)
        if not team.recruiting:
            raise TeamNotRecruitingError()
        if await self.repository.count_active_members(team.id) >= hackathon.max_team_size:
            raise TeamFullError()
        if (
            await self.repository.get_application(team.id, current_user.id)
            is not None
        ):
            raise TeamApplicationExistsError()
        registration = await self.repository.get_registration_by_user_and_hackathon(
            current_user.id, hackathon.id
        )
        if registration is None or registration.status is not RegistrationStatus.ACCEPTED:
            raise TeamMemberMismatchError()
        application = TeamApplication(
            team_id=team.id,
            user_id=current_user.id,
            message=message,
        )
        try:
            await self.repository.add_application(application)
            await self._commit()
            return application
        except SQLAlchemyError:
            await self._rollback()
            raise

    async def withdraw_application(
        self,
        hackathon_public_id: uuid.UUID,
        team_public_id: uuid.UUID,
        current_user: User,
    ) -> None:
        hackathon = await self._get_hackathon(hackathon_public_id)
        team = await self._get_team(team_public_id, hackathon.id)
        application = await self.repository.get_application(team.id, current_user.id)
        if application is None:
            raise TeamApplicationNotFoundError()
        if application.status is not TeamApplicationStatus.PENDING:
            raise TeamApplicationClosedError()
        try:
            await self.repository.delete_application(application)
            await self._commit()
        except SQLAlchemyError:
            await self._rollback()
            raise

    async def list_applications(
        self,
        hackathon_public_id: uuid.UUID,
        team_public_id: uuid.UUID,
        current_user: User,
    ) -> list[TeamApplication]:
        hackathon = await self._get_managed_hackathon(hackathon_public_id, current_user)
        team = await self._get_team(team_public_id, hackathon.id)
        return await self.repository.list_applications_with_users(team.id)

    async def decide_application(
        self,
        hackathon_public_id: uuid.UUID,
        team_public_id: uuid.UUID,
        application_public_id: uuid.UUID,
        accept: bool,
        current_user: User,
    ) -> TeamApplication:
        hackathon = await self._get_managed_hackathon(hackathon_public_id, current_user)
        self._ensure_teams_enabled(hackathon)
        if datetime.now(UTC) >= hackathon.end_date:
            raise TeamChangeLockedError()
        team = await self._get_team(team_public_id, hackathon.id)
        application = await self.repository.get_application_by_public_id(
            application_public_id
        )
        if application is None or application.team_id != team.id:
            raise TeamApplicationNotFoundError()
        if application.status is not TeamApplicationStatus.PENDING:
            raise TeamApplicationClosedError()
        if accept:
            await self._accept_application(hackathon, team, application)
        else:
            application.status = TeamApplicationStatus.DECLINED
        try:
            await self._commit()
        except SQLAlchemyError:
            await self._rollback()
            raise
        return application

    async def _accept_application(
        self,
        hackathon: Hackathon,
        team: Team,
        application: TeamApplication,
    ) -> None:
        await self.repository.lock_teams([team.id])
        if (
            await self.repository.count_active_members(team.id)
            >= hackathon.max_team_size
        ):
            raise TeamFullError()
        registration = await self.repository.get_registration_by_user_and_hackathon(
            application.user_id, hackathon.id
        )
        if registration is None or registration.status is not RegistrationStatus.ACCEPTED:
            raise TeamMemberMismatchError()
        old_team_id = registration.team_id
        if old_team_id is not None and old_team_id != team.id:
            await self.delete_empty_team_without_history(old_team_id)
        registration.team_id = team.id
        application.status = TeamApplicationStatus.ACCEPTED
        if self.notification_service is not None:
            await self.notification_service.notify_team_changed(
                user_id=registration.user_id,
                hackathon_name=hackathon.name,
                hackathon_public_id=hackathon.public_id,
                team_name=team.name,
            )

    async def _get_hackathon(self, public_id: uuid.UUID) -> Hackathon:
        hackathon = await self.hackathon_repository.get_active_by_public_id(public_id)
        if hackathon is None:
            raise HackathonNotFoundError()
        return hackathon

    async def _get_team(
        self,
        team_public_id: uuid.UUID,
        hackathon_id: int,
    ) -> Team:
        team = await self.repository.get_team_in_hackathon_by_public_id(team_public_id, hackathon_id)
        if team is None:
            raise TeamNotFoundError()
        return team
