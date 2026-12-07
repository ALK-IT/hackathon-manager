from src.common.errors import APIError, ErrorCode


class CertificateError(APIError):
    status_code = 400
    error_code = ErrorCode.CERTIFICATE_ERROR
    detail = "Certificate operation failed."


class CertificateNotFoundError(CertificateError):
    status_code = 404
    error_code = ErrorCode.CERTIFICATE_NOT_FOUND
    detail = "Certificate does not exist."
