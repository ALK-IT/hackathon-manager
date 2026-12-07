from src.common.errors import APIError, ErrorCode


class SurveyError(APIError):
    status_code = 400
    error_code = ErrorCode.SURVEY_ERROR
    detail = "Survey operation failed."


class SurveyNotFoundError(SurveyError):
    status_code = 404
    error_code = ErrorCode.SURVEY_NOT_FOUND
    detail = "Survey does not exist."


class SurveyClosedError(SurveyError):
    status_code = 409
    error_code = ErrorCode.SURVEY_CLOSED
    detail = "This survey is closed."


class SurveyAlreadyAnsweredError(SurveyError):
    status_code = 409
    error_code = ErrorCode.SURVEY_ALREADY_ANSWERED
    detail = "You already answered this survey."


class SurveyNotParticipantError(SurveyError):
    status_code = 403
    error_code = ErrorCode.SURVEY_NOT_PARTICIPANT
    detail = "Only accepted participants can answer this survey."


class SurveyInvalidAnswersError(SurveyError):
    status_code = 422
    error_code = ErrorCode.SURVEY_INVALID_ANSWERS
    detail = "Answers do not match the survey questions."
