from src.common.errors import APIError, ErrorCode


class TeamError(APIError):
    status_code = 400
    error_code = ErrorCode.TEAM_ERROR
    detail = "Team operation failed."


class TeamNotFoundError(TeamError):
    status_code = 404
    error_code = ErrorCode.TEAM_NOT_FOUND
    detail = "Team does not exist for this hackathon."


class TeamFullError(TeamError):
    status_code = 409
    error_code = ErrorCode.TEAM_FULL
    detail = "Team has reached its maximum number of members."


class TeamChangeLockedError(TeamError):
    status_code = 409
    error_code = ErrorCode.TEAM_CHANGE_LOCKED
    detail = "Teams can only be changed before the hackathon starts."


class TeamsDisabledError(TeamError):
    status_code = 409
    error_code = ErrorCode.TEAMS_DISABLED
    detail = "Teams are disabled for this hackathon."


class TeamNameAlreadyExistsError(TeamError):
    status_code = 409
    error_code = ErrorCode.TEAM_NAME_TAKEN
    detail = "A team with this name already exists for this hackathon."


class TeamJoinCodeGenerationError(TeamError):
    status_code = 503
    error_code = ErrorCode.TEAM_JOIN_CODE_GENERATION_FAILED
    detail = "A unique team join code could not be generated. Please try again."


class TeamPermissionDeniedError(TeamError):
    status_code = 403
    error_code = ErrorCode.TEAM_PERMISSION_DENIED
    detail = "You do not have permission to view teams for this hackathon."


class TeamDeletionBlockedError(TeamError):
    status_code = 409
    error_code = ErrorCode.TEAM_DELETE_BLOCKED
    detail = "Team cannot be deleted because it still has registrations or history."


class TeamMemberMismatchError(TeamError):
    status_code = 409
    error_code = ErrorCode.TEAM_MEMBER_MISMATCH
    detail = "The registration does not belong to this team."


class TeamApplicationError(TeamError):
    status_code = 400
    error_code = ErrorCode.TEAM_APPLICATION_ERROR
    detail = "Team application operation failed."


class TeamApplicationNotFoundError(TeamApplicationError):
    status_code = 404
    error_code = ErrorCode.TEAM_APPLICATION_NOT_FOUND
    detail = "Team application does not exist."


class TeamApplicationExistsError(TeamApplicationError):
    status_code = 409
    error_code = ErrorCode.TEAM_APPLICATION_EXISTS
    detail = "You already applied to this team."


class TeamNotRecruitingError(TeamApplicationError):
    status_code = 409
    error_code = ErrorCode.TEAM_NOT_RECRUITING
    detail = "This team is not recruiting."


class TeamApplicationClosedError(TeamApplicationError):
    status_code = 409
    error_code = ErrorCode.TEAM_APPLICATION_CLOSED
    detail = "This application is no longer pending."
