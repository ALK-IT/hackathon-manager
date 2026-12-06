from src.common.errors import APIError, ErrorCode


class ScheduleError(APIError):
    status_code = 400
    error_code = ErrorCode.SCHEDULE_ERROR
    detail = "Schedule operation failed."


class ScheduleItemNotFoundError(ScheduleError):
    status_code = 404
    error_code = ErrorCode.SCHEDULE_ITEM_NOT_FOUND
    detail = "Schedule item does not exist for this hackathon."


class SchedulePermissionDeniedError(ScheduleError):
    status_code = 403
    error_code = ErrorCode.SCHEDULE_PERMISSION_DENIED
    detail = "You do not have permission to perform this operation."


class InvalidScheduleItemError(ScheduleError):
    status_code = 422
    error_code = ErrorCode.INVALID_SCHEDULE_ITEM
    detail = "Schedule item times must fall within the hackathon window."
