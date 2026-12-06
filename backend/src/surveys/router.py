import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Response, status

from src.auth.dependencies import get_current_user
from src.auth.models import User
from src.surveys.dependencies import get_survey_service
from src.surveys.schemas import (
    SurveyCreate,
    SurveyListResponse,
    SurveyResponse,
    SurveyResults,
    SurveySubmit,
    SurveyUpdate,
)
from src.surveys.service import SurveyService

router = APIRouter(prefix="/api", tags=["surveys"])


def _to_response(survey, *, responses_count: int = 0, answered: bool = False) -> SurveyResponse:
    return SurveyResponse(
        public_id=survey.public_id,
        title=survey.title,
        description=survey.description,
        questions=survey.questions,
        is_open=survey.is_open,
        responses_count=responses_count,
        answered=answered,
        created_at=survey.created_at,
    )


@router.post(
    "/hackathons/{hackathon_public_id}/surveys",
    response_model=SurveyResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_survey(
    hackathon_public_id: uuid.UUID,
    data: SurveyCreate,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[SurveyService, Depends(get_survey_service)],
) -> SurveyResponse:
    survey = await service.create_survey(hackathon_public_id, data, current_user)
    return _to_response(survey)


@router.get(
    "/hackathons/{hackathon_public_id}/surveys",
    response_model=SurveyListResponse,
)
async def list_surveys(
    hackathon_public_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[SurveyService, Depends(get_survey_service)],
) -> SurveyListResponse:
    entries = await service.list_for_hackathon(
        hackathon_public_id,
        current_user,
    )
    return SurveyListResponse(
        items=[
            _to_response(survey, responses_count=count)
            for survey, count in entries
        ]
    )


@router.get(
    "/me/surveys",
    response_model=SurveyListResponse,
)
async def list_my_surveys(
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[SurveyService, Depends(get_survey_service)],
) -> SurveyListResponse:
    surveys = await service.list_open_for_user(current_user)
    items = []
    for survey in surveys:
        answered = await service.user_answered(survey, current_user)
        items.append(_to_response(survey, answered=answered))
    return SurveyListResponse(items=items)


@router.patch(
    "/surveys/{survey_public_id}",
    response_model=SurveyResponse,
)
async def update_survey(
    survey_public_id: uuid.UUID,
    data: SurveyUpdate,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[SurveyService, Depends(get_survey_service)],
) -> SurveyResponse:
    survey = await service.update_survey(survey_public_id, data, current_user)
    return _to_response(survey)


@router.delete(
    "/surveys/{survey_public_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def delete_survey(
    survey_public_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[SurveyService, Depends(get_survey_service)],
) -> Response:
    await service.delete_survey(survey_public_id, current_user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/surveys/{survey_public_id}/responses",
    status_code=status.HTTP_201_CREATED,
)
async def submit_survey_response(
    survey_public_id: uuid.UUID,
    data: SurveySubmit,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[SurveyService, Depends(get_survey_service)],
) -> Response:
    await service.submit_response(survey_public_id, data, current_user)
    return Response(status_code=status.HTTP_201_CREATED)


@router.get(
    "/surveys/{survey_public_id}/results",
    response_model=SurveyResults,
)
async def get_survey_results(
    survey_public_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[SurveyService, Depends(get_survey_service)],
) -> SurveyResults:
    return await service.get_results(survey_public_id, current_user)
