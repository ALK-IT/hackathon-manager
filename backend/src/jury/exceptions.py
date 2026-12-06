from src.common.errors import APIError, ErrorCode


class JurorError(APIError):
    status_code = 400
    error_code = ErrorCode.JUROR_ERROR
    detail = "Juror operation failed."


class JurorPermissionDeniedError(JurorError):
    status_code = 403
    error_code = ErrorCode.JUROR_PERMISSION_DENIED
    detail = "You do not have permission to perform this operation."


class JurorNotFoundError(JurorError):
    status_code = 404
    error_code = ErrorCode.JUROR_NOT_FOUND
    detail = "Juror does not exist for this hackathon."


class JurorUserNotFoundError(JurorError):
    status_code = 404
    error_code = ErrorCode.JUROR_USER_NOT_FOUND
    detail = "No account exists with this email address."


class JurorAlreadyAssignedError(JurorError):
    status_code = 409
    error_code = ErrorCode.JUROR_ALREADY_ASSIGNED
    detail = "This user is already a juror for this hackathon."


class JurorAssignmentExistsError(JurorError):
    status_code = 409
    error_code = ErrorCode.JUROR_ASSIGNMENT_EXISTS
    detail = "This juror is already assigned to this category."


class JurorAssignmentNotFoundError(JurorError):
    status_code = 404
    error_code = ErrorCode.JUROR_ASSIGNMENT_NOT_FOUND
    detail = "This juror is not assigned to this category."
