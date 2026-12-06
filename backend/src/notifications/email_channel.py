import logging
import os

logger = logging.getLogger(__name__)


def get_email_notifications_enabled() -> bool:
    raw_value = os.environ.get("EMAIL_NOTIFICATIONS_ENABLED", "false").strip().lower()
    if raw_value in {"1", "true", "yes"}:
        return True
    if raw_value in {"0", "false", "no", ""}:
        return False
    raise RuntimeError("EMAIL_NOTIFICATIONS_ENABLED must be true or false")


def validate_email_notifications_configuration() -> None:
    get_email_notifications_enabled()
