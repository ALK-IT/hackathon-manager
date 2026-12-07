import logging
import uuid
from datetime import UTC, datetime
from decimal import Decimal

from sqlalchemy.exc import IntegrityError, SQLAlchemyError

from src.auth.email import EmailDeliveryError, EmailService
from src.auth.models import User
from src.competition.exceptions import (
    CannotVoteForOwnTeamError,
    CompetitionCategoryNameTakenError,
    CompetitionCategoryNotFoundError,
    CompetitionCategoryPermissionDeniedError,
    CompetitionEntryNotFoundError,
    InvalidCriterionScoresError,
    InvalidSubmissionDeadlineError,
    SubmissionDeadlinePassedError,
    SubmissionNotClosedError,
    VoteNotFoundError,
    VotingNotOpenError,
)
from src.competition.models import CompetitionCategory, CompetitionEntry, CompetitionVote
from src.competition.repository import CompetitionRepository
from src.competition.schemas import (
    CompetitionCategoryCreate,
    CompetitionCategoryUpdate,
    CompetitionEntryEvaluationUpdate,
    CompetitionEntryUpsert,
)
from src.hackathon_tasks.exceptions import (
    TeamRequiredForSubmissionError,
)
from src.hackathons.access import can_manage_hackathon
from src.hackathons.exceptions import HackathonNotFoundError
from src.hackathons.models import Hackathon
from src.hackathons.repository import HackathonRepository
from src.notifications.email_channel import get_email_notifications_enabled
from src.notifications.preferences_repository import (
    NotificationPreferenceRepository,
)
from src.registration.exceptions import RegistrationNotAcceptedError
from src.registration.models import Registration, RegistrationStatus
from src.registration.repository import RegistrationRepository
from src.teams.repository import TeamRepository

logger = logging.getLogger(__name__)


class CompetitionService:
    def __init__(
        self,
        repository: CompetitionRepository,
        hackathon_repository: HackathonRepository,
        registration_repository: RegistrationRepository,
        team_repository: TeamRepository,
        email_service: EmailService,
        preference_repository: NotificationPreferenceRepository | None = None,
        jury_repository=None,
    ) -> None:
        self.repository = repository
        self.hackathon_repository = hackathon_repository
        self.registration_repository = registration_repository
        self.team_repository = team_repository
        self.email_service = email_service
        self.preference_repository = preference_repository
        self.jury_repository = jury_repository

    async def list_categories(
        self,
        hackathon_public_id: uuid.UUID,
        current_user: User | None,
    ) -> list[CompetitionCategory]:
        hackathon = await self._get_hackathon(hackathon_public_id)
        if current_user is not None and can_manage_hackathon(hackathon, current_user):
            return await self.repository.list_categories_by_hackathon_id(hackathon.id)
        if current_user is not None:
            await self._get_accepted_registration(hackathon_public_id, current_user)
        return await self.repository.list_categories_by_hackathon_id(
            hackathon.id,
            visible_before=datetime.now(UTC),
        )

    async def create_category(
        self,
        hackathon_public_id: uuid.UUID,
        data: CompetitionCategoryCreate,
        current_user: User,
    ) -> CompetitionCategory:
        hackathon = await self._get_managed_hackathon(hackathon_public_id, current_user)
        self._validate_deadline(data.submission_deadline, hackathon)
        visible_from = data.visible_from or hackathon.start_date
        if await self.repository.get_category_by_name(hackathon.id, data.name) is not None:
            raise CompetitionCategoryNameTakenError()
        category = CompetitionCategory(
            hackathon_id=hackathon.id,
            name=data.name,
            description=data.description,
            name_i18n={"pl": data.name, "en": data.name_en or data.name},
            description_i18n={
                "pl": data.description,
                "en": data.description_en or data.description,
            },
            criteria=[criterion.model_dump() for criterion in data.criteria],
            visible_from=visible_from,
            submission_deadline=data.submission_deadline,
        )
        try:
            await self.repository.add_category(category)
            await self.repository.commit()
        except SQLAlchemyError:
            await self.repository.rollback()
            raise
        if visible_from <= datetime.now(UTC):
            await self._send_category_emails(hackathon, category)
        return category

    async def _send_category_emails(
        self,
        hackathon: Hackathon,
        category: CompetitionCategory,
    ) -> None:
        if not get_email_notifications_enabled():
            return
        recipients = await self.repository.list_accepted_participant_recipients(hackathon.id)
        if self.preference_repository is not None:
            allowed_ids = await self.preference_repository.filter_allowed_user_ids(
                [user_id for user_id, _ in recipients],
                "competition_category_published",
                channel="email",
            )
            recipients = [pair for pair in recipients if pair[0] in allowed_ids]
        for _recipient_user_id, recipient in recipients:
            try:
                await self.email_service.send_competition_category_published(
                    recipient,
                    hackathon.name,
                    str(hackathon.public_id),
                    category.name,
                )
            except EmailDeliveryError:
                logger.warning(
                    "Competition category email delivery failed",
                    extra={"category_public_id": str(category.public_id)},
                    exc_info=True,
                )

    async def update_category(
        self,
        hackathon_public_id: uuid.UUID,
        category_public_id: uuid.UUID,
        data: CompetitionCategoryUpdate,
        current_user: User,
    ) -> CompetitionCategory:
        hackathon = await self._get_managed_hackathon(hackathon_public_id, current_user)
        category = await self._get_category(category_public_id, hackathon_public_id)
        updates = data.model_dump(exclude_unset=True)
        if "submission_deadline" in updates:
            self._validate_deadline(updates["submission_deadline"], hackathon)
        if (
            "name" in updates
            and updates["name"] != category.name
            and await self.repository.get_category_by_name(hackathon.id, updates["name"])
            is not None
        ):
            raise CompetitionCategoryNameTakenError()
        updates.pop("name_en", None)
        updates.pop("description_en", None)
        for field, value in updates.items():
            if field == "criteria":
                category.criteria = (
                    [criterion.model_dump() for criterion in data.criteria]
                    if data.criteria is not None
                    else []
                )
            else:
                setattr(category, field, value)
        if "name_en" in data.model_fields_set:
            category.name_i18n = {"pl": category.name, "en": data.name_en or category.name}
        elif "name" in data.model_fields_set:
            category.name_i18n = {**category.name_i18n, "pl": category.name}
        if "description_en" in data.model_fields_set:
            category.description_i18n = {
                "pl": category.description,
                "en": data.description_en or category.description,
            }
        elif "description" in data.model_fields_set:
            category.description_i18n = {
                **category.description_i18n,
                "pl": category.description,
            }
        try:
            await self.repository.commit()
            await self.repository.refresh_updated_at(category)
            return category
        except SQLAlchemyError:
            await self.repository.rollback()
            raise

    async def delete_category(
        self,
        hackathon_public_id: uuid.UUID,
        category_public_id: uuid.UUID,
        current_user: User,
    ) -> None:
        await self._get_managed_hackathon(hackathon_public_id, current_user)
        category = await self._get_category(category_public_id, hackathon_public_id)
        try:
            await self.repository.delete_category(category)
            await self.repository.commit()
        except SQLAlchemyError:
            await self.repository.rollback()
            raise

    async def upsert_entry(
        self,
        hackathon_public_id: uuid.UUID,
        category_public_id: uuid.UUID,
        data: CompetitionEntryUpsert,
        current_user: User,
    ) -> CompetitionEntry:
        registration = await self._get_accepted_registration(hackathon_public_id, current_user)
        if registration.team_id is None:
            raise TeamRequiredForSubmissionError()
        category = await self._get_category(category_public_id, hackathon_public_id)
        if datetime.now(UTC) >= category.submission_deadline:
            raise SubmissionDeadlinePassedError()

        try:
            await self.team_repository.get_by_id_for_update(registration.team_id)
            entry = await self.repository.get_entry(category.id, registration.team_id)
            if entry is None:
                entry = CompetitionEntry(
                    category_id=category.id,
                    team=registration.team,
                    github_url=data.github_url,
                    submitted_by=current_user,
                )
                await self.repository.add_entry(entry)
            else:
                entry.github_url = data.github_url
                entry.submitted_by = current_user
            await self.repository.commit()
            await self.repository.refresh_updated_at(entry)
            return entry
        except IntegrityError:
            await self.repository.rollback()
            raise
        except SQLAlchemyError:
            await self.repository.rollback()
            raise

    async def list_entries(
        self,
        hackathon_public_id: uuid.UUID,
        category_public_id: uuid.UUID,
        current_user: User,
    ) -> tuple[list[CompetitionEntry], int]:
        hackathon = await self._get_hackathon(hackathon_public_id)
        category = await self._get_category(category_public_id, hackathon_public_id)
        if not can_manage_hackathon(hackathon, current_user):
            juror_assigned = self.jury_repository is not None and (
                await self.jury_repository.is_assigned_to_category(
                    hackathon.id, current_user.id, category.id
                )
            )
            if not juror_assigned:
                if not category.voting_enabled:
                    raise CompetitionCategoryPermissionDeniedError()
                await self._get_accepted_registration(hackathon_public_id, current_user)
        return await self.repository.list_entries(category.id)

    async def get_own_entry(
        self,
        hackathon_public_id: uuid.UUID,
        category_public_id: uuid.UUID,
        current_user: User,
    ) -> CompetitionEntry:
        registration = await self._get_accepted_registration(hackathon_public_id, current_user)
        category = await self._get_category(category_public_id, hackathon_public_id)
        if registration.team_id is None:
            raise TeamRequiredForSubmissionError()
        entry = await self.repository.get_entry(category.id, registration.team_id)
        if entry is None:
            raise CompetitionCategoryNotFoundError()
        return entry

    async def evaluate_entry(
        self,
        hackathon_public_id: uuid.UUID,
        category_public_id: uuid.UUID,
        entry_public_id: uuid.UUID,
        data: CompetitionEntryEvaluationUpdate,
        current_user: User,
    ) -> CompetitionEntry:
        hackathon = await self._get_hackathon(hackathon_public_id)
        category = await self._get_category(category_public_id, hackathon_public_id)
        if not can_manage_hackathon(hackathon, current_user) and (
            self.jury_repository is None
            or not (
                await self.jury_repository.is_assigned_to_category(
                    hackathon.id, current_user.id, category.id
                )
            )
        ):
            raise CompetitionCategoryPermissionDeniedError()
        if datetime.now(UTC) < category.submission_deadline:
            raise SubmissionNotClosedError()
        entry = await self.repository.get_entry_for_update(entry_public_id, category.id)
        if entry is None:
            raise CompetitionEntryNotFoundError()

        criteria = category.criteria
        scores = sorted(data.criterion_scores, key=lambda item: item.criterion_index)
        if criteria:
            if len(scores) != len(criteria) or [item.criterion_index for item in scores] != list(
                range(len(criteria))
            ):
                raise InvalidCriterionScoresError()
            for criterion, criterion_score in zip(criteria, scores, strict=True):
                if criterion_score.points > Decimal(str(criterion["max_points"])):
                    raise InvalidCriterionScoresError()
            final_score = sum((item.points for item in scores), Decimal(0))
        elif data.score is not None:
            final_score = data.score
        else:
            raise InvalidCriterionScoresError()

        try:
            entry.criterion_scores = [
                {
                    "criterion_index": item.criterion_index,
                    "points": float(item.points),
                }
                for item in scores
            ]
            entry.score = final_score
            entry.feedback = data.feedback
            entry.evaluated_at = datetime.now(UTC)
            entry.evaluated_by = current_user
            await self.repository.commit()
            await self.repository.refresh_updated_at(entry)
            return entry
        except SQLAlchemyError:
            await self.repository.rollback()
            raise

    async def category_leaderboard(
        self,
        hackathon_public_id: uuid.UUID,
        category_public_id: uuid.UUID,
        current_user: User,
    ) -> list[tuple[int, uuid.UUID, str, Decimal]]:
        hackathon = await self._get_hackathon(hackathon_public_id)
        category = await self._get_category(category_public_id, hackathon_public_id)
        if can_manage_hackathon(hackathon, current_user):
            return await self.repository.category_leaderboard(category.id)
        if self.jury_repository is not None and (
            await self.jury_repository.is_assigned_to_category(
                hackathon.id, current_user.id, category.id
            )
        ):
            return await self.repository.category_leaderboard(category.id)
        if not category.results_visible or datetime.now(UTC) < hackathon.end_date:
            raise CompetitionCategoryPermissionDeniedError()
        return await self.repository.category_leaderboard(category.id)

    async def cast_vote(
        self,
        hackathon_public_id: uuid.UUID,
        category_public_id: uuid.UUID,
        entry_public_id: uuid.UUID,
        current_user: User,
    ) -> CompetitionVote:
        registration = await self._get_accepted_registration(hackathon_public_id, current_user)
        category = await self._get_category(category_public_id, hackathon_public_id)
        entry = await self.repository.get_entry_by_public_id(entry_public_id)
        if entry is None or entry.category_id != category.id:
            raise CompetitionEntryNotFoundError()
        self._ensure_voting_open(category, registration)
        if registration.team_id is not None and entry.team_id == registration.team_id:
            raise CannotVoteForOwnTeamError()
        try:
            existing = await self.repository.get_vote_for_update(category.id, current_user.id)
            if existing is not None:
                existing.entry_id = entry.id
                vote = existing
            else:
                vote = CompetitionVote(
                    category_id=category.id,
                    entry_id=entry.id,
                    user_id=current_user.id,
                )
                await self.repository.add_vote(vote)
            await self.repository.commit()
            loaded = await self.repository.get_vote(category.id, current_user.id)
            return loaded if loaded is not None else vote
        except SQLAlchemyError:
            await self.repository.rollback()
            raise

    async def retract_vote(
        self,
        hackathon_public_id: uuid.UUID,
        category_public_id: uuid.UUID,
        current_user: User,
    ) -> None:
        registration = await self._get_accepted_registration(hackathon_public_id, current_user)
        category = await self._get_category(category_public_id, hackathon_public_id)
        self._ensure_voting_open(category, registration)
        vote = await self.repository.get_vote(category.id, current_user.id)
        if vote is None:
            raise VoteNotFoundError()
        try:
            await self.repository.delete_vote(vote)
            await self.repository.commit()
        except SQLAlchemyError:
            await self.repository.rollback()
            raise

    async def get_own_vote(
        self,
        hackathon_public_id: uuid.UUID,
        category_public_id: uuid.UUID,
        current_user: User,
    ) -> CompetitionVote:
        await self._get_accepted_registration(hackathon_public_id, current_user)
        category = await self._get_category(category_public_id, hackathon_public_id)
        vote = await self.repository.get_vote(category.id, current_user.id)
        if vote is None:
            raise VoteNotFoundError()
        return vote

    @staticmethod
    def _ensure_voting_open(category: CompetitionCategory, registration) -> None:
        if not category.voting_enabled:
            raise VotingNotOpenError()
        now = datetime.now(UTC)
        if now < category.submission_deadline:
            raise VotingNotOpenError()
        if category.voting_deadline is not None and now >= category.voting_deadline:
            raise VotingNotOpenError()

    @staticmethod
    def _validate_deadline(submission_deadline: datetime, hackathon: Hackathon) -> None:
        if submission_deadline >= hackathon.end_date:
            raise InvalidSubmissionDeadlineError()

    async def _get_hackathon(self, public_id: uuid.UUID) -> Hackathon:
        hackathon = await self.hackathon_repository.get_active_by_public_id(public_id)
        if hackathon is None:
            raise HackathonNotFoundError()
        return hackathon

    async def _get_managed_hackathon(
        self,
        public_id: uuid.UUID,
        current_user: User,
    ) -> Hackathon:
        hackathon = await self._get_hackathon(public_id)
        if not can_manage_hackathon(hackathon, current_user):
            raise CompetitionCategoryPermissionDeniedError()
        return hackathon

    async def _get_category(
        self,
        category_public_id: uuid.UUID,
        hackathon_public_id: uuid.UUID,
    ) -> CompetitionCategory:
        category = await self.repository.get_category_by_public_id_and_hackathon(
            category_public_id,
            hackathon_public_id,
        )
        if category is None:
            raise CompetitionCategoryNotFoundError()
        return category

    async def _get_accepted_registration(
        self,
        hackathon_public_id: uuid.UUID,
        current_user: User,
    ) -> Registration:
        registration = await self.registration_repository.get_by_hackathon_and_user(
            hackathon_public_id,
            current_user.public_id,
        )
        if registration is None or registration.status is not RegistrationStatus.ACCEPTED:
            raise RegistrationNotAcceptedError()
        return registration
