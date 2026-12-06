import asyncio
import logging
import smtplib
import ssl
from collections.abc import Awaitable
from email.message import EmailMessage
from urllib.parse import urlencode

from src.auth.config import (
    get_email_from,
    get_frontend_url,
    get_smtp_credentials,
    get_smtp_host,
    get_smtp_port,
    get_smtp_starttls,
)

logger = logging.getLogger(__name__)


def _email_header_text(value: str) -> str:
    return " ".join(value.replace("\r", " ").replace("\n", " ").split())


class EmailDeliveryError(Exception):
    pass


async def deliver_email(send_operation: Awaitable[None]) -> bool:
    try:
        await send_operation
    except EmailDeliveryError:
        logger.warning("Authentication email delivery failed", exc_info=True)
        return False
    return True


class EmailService:
    async def send_verification(self, recipient: str, token: str) -> None:
        url = f"{get_frontend_url()}/verify-email?{urlencode({'token': token})}"
        await self._send(
            recipient,
            "Potwierdź konto w hackathon-manager",
            f"Potwierdź adres e-mail, otwierając link:\n\n{url}\n\nLink jest ważny 24 godziny.",
        )

    async def send_password_reset(self, recipient: str, token: str) -> None:
        url = f"{get_frontend_url()}/reset-password?{urlencode({'token': token})}"
        await self._send(
            recipient,
            "Reset hasła w hackathon-manager",
            f"Ustaw nowe hasło, otwierając link:\n\n{url}\n\nLink jest ważny 30 minut. "
            "Jeżeli nie prosisz o reset, zignoruj tę wiadomość.",
        )

    async def send_registration_status_changed(
        self,
        recipient: str,
        hackathon_name: str,
        hackathon_public_id: str,
        status: str,
    ) -> None:
        status_labels = {
            "accepted": "zaakceptowane",
            "rejected": "odrzucone",
        }
        safe_hackathon_name = _email_header_text(hackathon_name)
        status_label = status_labels.get(status, status)
        url = f"{get_frontend_url()}/hackathons/{hackathon_public_id}"
        await self._send(
            recipient,
            f"Zmiana statusu zgłoszenia: {safe_hackathon_name}",
            f"Status Twojego zgłoszenia na hackathon „{safe_hackathon_name}” został zmieniony "
            f"na: {status_label}.\n\nSzczegóły wydarzenia: {url}",
        )

    async def send_article_published(
        self,
        recipient: str,
        hackathon_name: str,
        hackathon_public_id: str,
        article_title: str,
    ) -> None:
        safe_hackathon_name = _email_header_text(hackathon_name)
        safe_article_title = _email_header_text(article_title)
        url = f"{get_frontend_url()}/hackathons/{hackathon_public_id}"
        await self._send(
            recipient,
            f"Nowy wpis w hackathonie: {safe_hackathon_name}",
            f"W organizowanym przez nas hackathonie „{safe_hackathon_name}” opublikowano nowy wpis: "
            f"„{safe_article_title}”.\n\nZobacz aktualności: {url}",
        )

    async def send_competition_category_published(
        self,
        recipient: str,
        hackathon_name: str,
        hackathon_public_id: str,
        category_name: str,
    ) -> None:
        safe_hackathon_name = _email_header_text(hackathon_name)
        safe_category_name = _email_header_text(category_name)
        url = f"{get_frontend_url()}/hackathons/{hackathon_public_id}"
        await self._send(
            recipient,
            f"Nowa kategoria konkursowa: {safe_category_name}",
            f"W hackathonie „{safe_hackathon_name}” wystartowała kategoria konkursowa "
            f"„{safe_category_name}”. Zgłoszenia przyjmowane są do jej terminu.\n\n"
            f"Sprawdź szczegóły: {url}",
        )

    async def _send(self, recipient: str, subject: str, content: str) -> None:
        try:
            message = EmailMessage()
            message["From"] = get_email_from()
            message["To"] = recipient
            message["Subject"] = subject
            message.set_content(content)
            await asyncio.to_thread(self._send_sync, message)
        except (OSError, smtplib.SMTPException, ValueError) as exc:
            logger.exception("Could not send email")
            raise EmailDeliveryError from exc

    @staticmethod
    def _send_sync(message: EmailMessage) -> None:
        username, password = get_smtp_credentials()
        with smtplib.SMTP(get_smtp_host(), get_smtp_port(), timeout=10) as smtp:
            if get_smtp_starttls():
                smtp.starttls(context=ssl.create_default_context())
            if username and password:
                smtp.login(username, password)
            smtp.send_message(message)
