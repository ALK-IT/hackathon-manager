import io
import uuid
from datetime import UTC, datetime

from reportlab.lib.pagesizes import A4, landscape
from reportlab.pdfgen import canvas

from src.certificates.models import Certificate

PAGE = landscape(A4)


def build_certificate_pdf(certificate: Certificate) -> bytes:
    buffer = io.BytesIO()
    pdf = canvas.Canvas(buffer, pagesize=PAGE)
    width, height = PAGE
    pdf.setTitle("Certificate")

    pdf.setFillColorRGB(0.71, 0.53, 0.37)
    pdf.rect(30, 30, width - 60, height - 60, stroke=0, fill=1)
    pdf.setFillColorRGB(0.01, 0.04, 0.16)
    pdf.rect(42, 42, width - 84, height - 84, stroke=0, fill=1)

    pdf.setFillColorRGB(1.0, 0.97, 0.91)
    pdf.setFont("Helvetica-Bold", 13)
    pdf.drawCentredString(
        width / 2,
        height - 110,
        "CERTYFIKAT UDZIAŁU · CERTIFICATE OF PARTICIPATION",
    )

    pdf.setFont("Helvetica", 30)
    pdf.drawCentredString(
        width / 2,
        height - 190,
        certificate.hackathon.name,
    )

    pdf.setFont("Helvetica", 14)
    pdf.drawCentredString(
        width / 2,
        height - 240,
        "niniejszym potwierdza udział w wydarzeniu następującej osoby:",
    )

    pdf.setFont("Helvetica-Bold", 26)
    pdf.drawCentredString(
        width / 2,
        height - 310,
        certificate.recipient_name,
    )

    start = certificate.hackathon.start_date
    end = certificate.hackathon.end_date
    pdf.setFont("Helvetica", 12)
    pdf.drawCentredString(
        width / 2,
        height - 370,
        f"{start.date().isoformat()} — {end.date().isoformat()}",
    )

    pdf.setFont("Helvetica", 10)
    pdf.drawCentredString(
        width / 2,
        90,
        (
            f"Wystawiono / Issued: "
            f"{certificate.issued_at.astimezone(UTC).date().isoformat()}"
        ),
    )
    pdf.drawCentredString(
        width / 2,
        72,
        f"Weryfikacja / Verification: {certificate.public_id}",
    )

    pdf.showPage()
    pdf.save()
    return buffer.getvalue()
