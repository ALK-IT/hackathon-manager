from src.common.errors import APIError, ErrorCode


class CompetitionError(APIError):
    status_code = 400
    error_code = ErrorCode.COMPETITION_ERROR
    detail = "Competition operation failed."


class CompetitionCategoryNotFoundError(CompetitionError):
    status_code = 404
    error_code = ErrorCode.COMPETITION_CATEGORY_NOT_FOUND
    detail = "Competition category does not exist for this hackathon."


class CompetitionCategoryPermissionDeniedError(CompetitionError):
    status_code = 403
    error_code = ErrorCode.COMPETITION_CATEGORY_PERMISSION_DENIED
    detail = "You do not have permission to perform this operation."


class CompetitionCategoryNameTakenError(CompetitionError):
    status_code = 409
    error_code = ErrorCode.COMPETITION_CATEGORY_NAME_TAKEN
    detail = "A competition category with this name already exists."


class SubmissionDeadlinePassedError(CompetitionError):
    status_code = 409
    error_code = ErrorCode.SUBMISSION_DEADLINE_PASSED
    detail = "The submission deadline for this category has passed."


class InvalidSubmissionDeadlineError(CompetitionError):
    status_code = 422
    error_code = ErrorCode.INVALID_SUBMISSION_DEADLINE
    detail = "submission_deadline must be earlier than the hackathon end date."


class CompetitionEntryNotFoundError(CompetitionError):
    status_code = 404
    error_code = ErrorCode.COMPETITION_ENTRY_NOT_FOUND
    detail = "Competition entry does not exist for this category."


class SubmissionNotClosedError(CompetitionError):
    status_code = 409
    error_code = ErrorCode.SUBMISSION_NOT_CLOSED
    detail = "Entries can only be evaluated after the category submission deadline."


class InvalidCriterionScoresError(CompetitionError):
    status_code = 422
    error_code = ErrorCode.INVALID_CRITERION_SCORES
    detail = "Every criterion must be scored within its configured point limit."


class CannotVoteForOwnTeamError(CompetitionError):
    status_code = 409
    error_code = ErrorCode.CANNOT_VOTE_FOR_OWN_TEAM
    detail = "You cannot vote for your own team."


class VotingNotOpenError(CompetitionError):
    status_code = 409
    error_code = ErrorCode.VOTING_NOT_OPEN
    detail = "Voting is not open for this category."


class VoteNotFoundError(CompetitionError):
    status_code = 404
    error_code = ErrorCode.VOTE_NOT_FOUND
    detail = "You have not voted in this category yet."
