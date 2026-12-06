import uuid

from sqlalchemy.exc import SQLAlchemyError

from src.auth.models import User
from src.hackathons.access import can_manage_hackathon
from src.hackathons.exceptions import HackathonNotFoundError
from src.hackathons.repository import HackathonRepository
from src.registration.models import Registration, RegistrationStatus
from src.surveys.exceptions import (
    SurveyAlreadyAnsweredError,
    SurveyInvalidAnswersError,
    SurveyClosedError,
    SurveyNotFoundError,
    SurveyNotParticipantError,
)
from src.surveys.models import Survey, SurveyResponse
from src.surveys.repository import SurveyRepository
from src.surveys.schemas import (
    SurveyQuestion,
    SurveyQuestionResult,
    SurveyResults,
    SurveySubmit,
)
from src.teams.exceptions import TeamPermissionDeniedError


class SurveyService:
    def __init__(
        self,
        repository: SurveyRepository,
        hackathon_repository: HackathonRepository,
    ) -> None:
        self.repository = repository
        self.hackathon_repository = hackathon_repository

    async def create_survey(
        self,
        hackathon_public_id: uuid.UUID,
        data,
        current_user: User,
    ) -> Survey:
        hackathon = await self._get_managed_hackathon(
            hackathon_public_id,
            current_user,
        )
        survey = Survey(
            hackathon_id=hackathon.id,
            title=data.title,
            description=data.description,
            questions=[question.model_dump() for question in data.questions],
            is_open=data.is_open,
        )
        try:
            await self.repository.add(survey)
            await self.repository.commit()
            return survey
        except SQLAlchemyError:
            await self.repository.rollback()
            raise

    async def update_survey(
        self,
        survey_public_id: uuid.UUID,
        data,
        current_user: User,
    ) -> Survey:
        survey = await self._get_managed_survey(survey_public_id, current_user)
        updates = data.model_dump(exclude_unset=True)
        for field, value in updates.items():
            setattr(survey, field, value)
        try:
            await self.repository.commit()
            return survey
        except SQLAlchemyError:
            await self.repository.rollback()
            raise

    async def delete_survey(
        self,
        survey_public_id: uuid.UUID,
        current_user: User,
    ) -> None:
        survey = await self._get_managed_survey(survey_public_id, current_user)
        try:
            await self.repository.delete(survey)
            await self.repository.commit()
        except SQLAlchemyError:
            await self.repository.rollback()
            raise

    async def list_for_hackathon(
        self,
        hackathon_public_id: uuid.UUID,
        current_user: User,
    ) -> list[tuple[Survey, int]]:
        hackathon = await self._get_managed_hackathon(
            hackathon_public_id,
            current_user,
        )
        surveys = await self.repository.list_by_hackathon(hackathon.id)
        counts = await self.repository.response_counts(
            [survey.id for survey in surveys]
        )
        return [(survey, counts.get(survey.id, 0)) for survey in surveys]

    async def list_open_for_user(self, user: User) -> list[Survey]:
        return await self.repository.list_for_user(user.id)

    async def user_answered(self, survey: Survey, user: User) -> bool:
        return (
            await self.repository.get_user_response(survey.id, user.id)
            is not None
        )

    async def submit_response(
        self,
        survey_public_id: uuid.UUID,
        data: SurveySubmit,
        current_user: User,
    ) -> SurveyResponse:
        survey = await self.repository.get_by_public_id(survey_public_id)
        if survey is None:
            raise SurveyNotFoundError()
        if not survey.is_open:
            raise SurveyClosedError()
        if not await self.repository.has_accepted_registration(
            survey.hackathon_id, current_user.id
        ):
            raise SurveyNotParticipantError()
        if await self.repository.get_user_response(
            survey.id, current_user.id
        ) is not None:
            raise SurveyAlreadyAnsweredError()
        self._validate_answers(survey, data)
        response = SurveyResponse(
            survey_id=survey.id,
            user_id=current_user.id,
            answers=[answer.model_dump() for answer in data.answers],
        )
        try:
            await self.repository.add_response(response)
            await self.repository.commit()
            return response
        except SQLAlchemyError:
            await self.repository.rollback()
            raise

    async def get_results(
        self,
        survey_public_id: uuid.UUID,
        current_user: User,
    ) -> SurveyResults:
        survey = await self._get_managed_survey(survey_public_id, current_user)
        responses = await self.repository.list_responses(survey.id)
        questions = [
            SurveyQuestion(**question) for question in survey.questions
        ]
        question_results = []
        for index, question in enumerate(questions):
            answers = [
                response.answers[index]["answer"]
                for response in responses
                if index < len(response.answers)
            ]
            if question.type == "scale_1_5":
                values = [value for value in answers if isinstance(value, int)]
                distribution = {str(n): 0 for n in range(1, 6)}
                for value in values:
                    distribution[str(value)] += 1
                question_results.append(
                    SurveyQuestionResult(
                        question=question.question,
                        type=question.type,
                        average=(
                            round(sum(values) / len(values), 2) if values else None
                        ),
                        distribution=distribution,
                    )
                )
            else:
                texts = [
                    value for value in answers if isinstance(value, str) and value
                ]
                question_results.append(
                    SurveyQuestionResult(
                        question=question.question,
                        type=question.type,
                        texts=texts,
                    )
                )
        return SurveyResults(
            survey_public_id=survey.public_id,
            title=survey.title,
            responses_count=len(responses),
            questions=question_results,
        )

    def _validate_answers(self, survey: Survey, data: SurveySubmit) -> None:
        questions = [SurveyQuestion(**q) for q in survey.questions]
        if len(data.answers) != len(questions):
            raise SurveyInvalidAnswersError()
        for question, answer in zip(questions, data.answers, strict=False):
            if question.required and answer.answer is None:
                raise SurveyInvalidAnswersError()
            if question.type == "scale_1_5":
                if not isinstance(answer.answer, int) or not 1 <= answer.answer <= 5:
                    raise SurveyInvalidAnswersError()
            elif not isinstance(answer.answer, str):
                raise SurveyInvalidAnswersError()

    async def _get_managed_survey(
        self,
        survey_public_id: uuid.UUID,
        current_user: User,
    ) -> Survey:
        survey = await self.repository.get_by_public_id(survey_public_id)
        if survey is None:
            raise SurveyNotFoundError()
        hackathon = await self.hackathon_repository.get_active_by_public_id(
            survey.hackathon.public_id
        )
        if hackathon is None or not can_manage_hackathon(
            hackathon, current_user
        ):
            raise TeamPermissionDeniedError()
        return survey

    async def _get_managed_hackathon(
        self,
        public_id: uuid.UUID,
        current_user: User,
    ):
        hackathon = await self.hackathon_repository.get_active_by_public_id(
            public_id
        )
        if hackathon is None:
            raise HackathonNotFoundError()
        if not can_manage_hackathon(hackathon, current_user):
            raise TeamPermissionDeniedError()
        return hackathon
