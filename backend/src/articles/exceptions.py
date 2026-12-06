from src.common.errors import APIError, ErrorCode


class ArticleError(APIError):
    status_code = 400
    error_code = ErrorCode.ARTICLE_ERROR
    detail = "Article operation failed."


class ArticleNotFoundError(ArticleError):
    status_code = 404
    error_code = ErrorCode.ARTICLE_NOT_FOUND
    detail = "Article does not exist for this hackathon."


class ArticlePermissionDeniedError(ArticleError):
    status_code = 403
    error_code = ErrorCode.ARTICLE_PERMISSION_DENIED
    detail = "You do not have permission to perform this operation."
