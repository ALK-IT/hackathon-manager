import uuid

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from src.registration.models import Registration, RegistrationStatus
from src.surveys.models import Survey, SurveyResponse


class SurveyRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def get_by_public_id(self, public_id: uuid.UUID) -> Survey | None:
        result = await self.session.scalars(
            select(Survey)
            .where(Survey.public_id == public_id)
            .options(selectinload(Survey.hackathon))
        )
        return result.one_or_none()

    async def list_by_hackathon(self, hackathon_id: int) -> list[Survey]:
        return list(
            (
                await self.session.scalars(
                    select(Survey)
                    .where(Survey.hackathon_id == hackathon_id)
                    .order_by(Survey.created_at, Survey.id)
                )
            ).all()
        )

    async def list_for_user(self, user_id: int) -> list[Survey]:
        return list(
            (
                await self.session.scalars(
                    select(Survey)
                    .join(
                        Registration,
                        (
                            Registration.hackathon_id == Survey.hackathon_id
                        )
                        & (Registration.user_id == user_id)
                        & (
                            Registration.status == RegistrationStatus.ACCEPTED
                        ),
                    )
                    .where(Survey.is_open.is_(True))
                    .order_by(Survey.created_at, Survey.id)
                )
            ).all()
        )

    async def response_counts(self, survey_ids: list[int]) -> dict[int, int]:
        if not survey_ids:
            return {}
        result = await self.session.execute(
            select(
                SurveyResponse.survey_id,
                func.count(SurveyResponse.id),
            )
            .where(SurveyResponse.survey_id.in_(survey_ids))
            .group_by(SurveyResponse.survey_id)
        )
        return {survey_id: count for survey_id, count in result.all()}

    async def get_user_response(
        self, survey_id: int, user_id: int
    ) -> SurveyResponse | None:
        return await self.session.scalar(
            select(SurveyResponse).where(
                SurveyResponse.survey_id == survey_id,
                SurveyResponse.user_id == user_id,
            )
        )

    async def list_responses(self, survey_id: int) -> list[SurveyResponse]:
        return list(
            (
                await self.session.scalars(
                    select(SurveyResponse)
                    .where(SurveyResponse.survey_id == survey_id)
                    .order_by(SurveyResponse.submitted_at, SurveyResponse.id)
                )
            ).all()
        )

    async def has_accepted_registration(
        self, hackathon_id: int, user_id: int
    ) -> bool:
        return (
            await self.session.scalar(
                select(func.count(Registration.id)).where(
                    Registration.hackathon_id == hackathon_id,
                    Registration.user_id == user_id,
                    Registration.status == RegistrationStatus.ACCEPTED,
                )
            )
            or 0
        ) > 0

    async def add(self, survey: Survey) -> Survey:
        self.session.add(survey)
        await self.session.flush()
        return survey

    async def add_response(self, response: SurveyResponse) -> SurveyResponse:
        self.session.add(response)
        await self.session.flush()
        return response

    async def delete(self, survey: Survey) -> None:
        await self.session.delete(survey)
        await self.session.flush()

    async def commit(self) -> None:
        await self.session.commit()

    async def rollback(self) -> None:
        await self.session.rollback()
