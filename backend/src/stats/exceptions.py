from src.common.errors import APIError, ErrorCode


class StatsError(APIError):
    status_code = 400
    error_code = ErrorCode.STATS_PERMISSION_DENIED
    detail = "Statistics operation failed."


class StatsPermissionDeniedError(StatsError):
    status_code = 403
    detail = "You do not have permission to view statistics for this hackathon."
