import html
import sys
from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import cm
from reportlab.platypus import (
    Image,
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

sys.path.insert(0, str(Path(__file__).parent))
from content import MANUAL_SUBTITLE, MANUAL_TITLE, SECTIONS

DOCS_DIR = Path(__file__).resolve().parents[2] / "docs"
ASSETS = DOCS_DIR / "assets"

NAVY = colors.HexColor("#030928")
PRIMARY = colors.HexColor("#B4865E")
LIGHT = colors.HexColor("#F2F5FF")


def _html_sections():
    parts = []
    for section in SECTIONS:
        parts.append(f"<section>")
        parts.append(f"<h2>{html.escape(section['title'])}</h2>")
        for block in section["blocks"]:
            kind = block[0]
            if kind == "p":
                parts.append(f"<p>{html.escape(block[1])}</p>")
            elif kind == "h3":
                parts.append(f"<h3>{html.escape(block[1])}</h3>")
            elif kind == "ul":
                parts.append("<ul>")
                for item in block[1]:
                    parts.append(f"<li>{html.escape(item)}</li>")
                parts.append("</ul>")
            elif kind == "ol":
                parts.append("<ol>")
                for item in block[1]:
                    parts.append(f"<li>{html.escape(item)}</li>")
                parts.append("</ol>")
            elif kind == "code":
                escaped = html.escape(block[1])
                parts.append(f"<pre>{escaped}</pre>")
            elif kind == "img2":
                _, paths = block
                left, left_cap, right, right_cap = paths
                parts.append(
                    "<figure>"
                    f"<img src=\"assets/{left}\" alt=\"{html.escape(left_cap)}\">"
                    f"<figcaption>{html.escape(left_cap)}</figcaption>"
                    "</figure>"
                    "<figure>"
                    f"<img src=\"assets/{right}\" alt=\"{html.escape(right_cap)}\">"
                    f"<figcaption>{html.escape(right_cap)}</figcaption>"
                    "</figure>"
                )
        if "image" in section:
            caption = html.escape(section.get("image_caption", ""))
            parts.append(
                "<figure>"
                f"<img src=\"assets/{section['image']}\" alt=\"{caption}\">"
                f"<figcaption>{caption}</figcaption>"
                "</figure>"
            )
        parts.append("</section>")
    return "\n".join(parts)


CSS = """
:root { --primary: #B4865E; --navy: #162447; --bg: #F2F5FF; --ink: #1c2340; }
* { box-sizing: border-box; }
body { font-family: 'Open Sans', 'Segoe UI', sans-serif; color: var(--ink);
       background: var(--bg); margin: 0; line-height: 1.6; }
header { background: var(--navy); color: #fff; padding: 3rem 2rem; }
header h1 { margin: 0 0 .5rem; letter-spacing: .05em; }
header p { margin: 0; color: #cdd6f4; }
main { max-width: 60rem; margin: 0 auto; padding: 2rem; }
section { background: #fff; border-radius: .75rem; padding: 1.5rem 2rem;
          margin-bottom: 2rem; box-shadow: 0 2px 8px rgba(3,9,40,.08); }
h2 { color: var(--primary); text-transform: uppercase; letter-spacing: .06em;
     border-bottom: 2px solid var(--primary); padding-bottom: .4rem; }
h3 { color: var(--navy); }
figure { margin: 1.5rem 0; text-align: center; }
figure img { max-width: 100%; border: 1px solid #d8def5; border-radius: .5rem; }
figcaption { font-size: .85rem; color: #5a6488; margin-top: .4rem; }
pre { background: var(--navy); color: #e6ecff; padding: 1rem 1.25rem;
      border-radius: .5rem; overflow-x: auto; font-size: .85rem; }
footer { text-align: center; color: #5a6488; padding: 2rem; font-size: .85rem; }
@media print { body { background: #fff; } section { box-shadow: none; } }
"""


def build_html():
    toc = "".join(
        f"<li><a href=\"#{i}\">{html.escape(s['title'])}</a></li>"
        for i, s in enumerate(SECTIONS)
    )
    sections = _html_sections()
    for i, s in enumerate(SECTIONS):
        sections = sections.replace("<section>", f"<section id=\"{i}\">", 1)
    document = f"""<!DOCTYPE html>
<html lang="pl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{html.escape(MANUAL_TITLE)}</title>
<style>{CSS}</style>
</head>
<body>
<header>
<h1>{html.escape(MANUAL_TITLE)}</h1>
<p>{html.escape(MANUAL_SUBTITLE)}</p>
</header>
<main>
<nav><ol>{toc}</ol></nav>
{sections}
</main>
<footer>Hackathon Manager · dokumentacja wygenerowana automatycznie</footer>
</body>
</html>"""
    target = DOCS_DIR / "instrukcja.html"
    target.write_text(document, encoding="utf-8")
    print(f"HTML: {target}")


def _pdf_image(path: Path, width=16 * cm, max_height=18 * cm):
    from reportlab.lib.utils import ImageReader

    reader = ImageReader(str(path))
    image_width, image_height = reader.getSize()
    aspect = image_height / image_width
    height = width * aspect
    if height > max_height:
        height = max_height
        width = height / aspect
    return Image(str(path), width=width, height=height)


def _footer(canvas, doc):
    canvas.saveState()
    canvas.setFillColor(PRIMARY)
    canvas.rect(0, A4[1] - 1.1 * cm, A4[0], 1.1 * cm, stroke=0, fill=1)
    canvas.setFillColor(colors.white)
    canvas.setFont("Helvetica-Bold", 9)
    canvas.drawString(2 * cm, A4[1] - 0.75 * cm, MANUAL_TITLE)
    canvas.drawRightString(A4[0] - 2 * cm, A4[1] - 0.75 * cm, MANUAL_SUBTITLE)
    canvas.setFillColor(colors.HexColor("#5a6488"))
    canvas.setFont("Helvetica", 8)
    canvas.drawCentredString(A4[0] / 2, 1 * cm, f"{doc.page}")
    canvas.restoreState()


def build_pdf():
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "ManualTitle",
        parent=styles["Title"],
        textColor=NAVY,
        fontSize=26,
        spaceAfter=10,
    )
    subtitle_style = ParagraphStyle(
        "ManualSubtitle",
        parent=styles["Normal"],
        textColor=PRIMARY,
        fontSize=11,
        spaceAfter=24,
    )
    h2_style = ParagraphStyle(
        "ManualH2", parent=styles["Heading1"], textColor=PRIMARY, fontSize=15
    )
    h3_style = ParagraphStyle(
        "ManualH3", parent=styles["Heading2"], textColor=NAVY, fontSize=12
    )
    body_style = ParagraphStyle(
        "ManualBody", parent=styles["Normal"], fontSize=10, leading=14
    )
    caption_style = ParagraphStyle(
        "ManualCaption",
        parent=styles["Normal"],
        fontSize=8,
        textColor=colors.HexColor("#5a6488"),
        alignment=1,
        spaceAfter=10,
    )
    code_style = ParagraphStyle(
        "ManualCode",
        parent=styles["Code"],
        fontName="Courier",
        fontSize=8,
        leading=11,
        backColor=LIGHT,
        borderPadding=6,
    )

    story = [
        Paragraph(MANUAL_TITLE, title_style),
        Paragraph(MANUAL_SUBTITLE, subtitle_style),
    ]
    for index, section in enumerate(SECTIONS):
        story.append(Paragraph(html.escape(section["title"]), h2_style))
        for block in section["blocks"]:
            kind = block[0]
            if kind == "p":
                story.append(Paragraph(html.escape(block[1]), body_style))
                story.append(Spacer(1, 6))
            elif kind == "h3":
                story.append(Paragraph(html.escape(block[1]), h3_style))
            elif kind in ("ul", "ol"):
                for item in block[1]:
                    marker = "• " if kind == "ul" else f"{block[1].index(item) + 1}. "
                    story.append(
                        Paragraph(f"{marker}{html.escape(item)}", body_style)
                    )
                story.append(Spacer(1, 6))
            elif kind == "code":
                for line in block[1].splitlines():
                    story.append(Paragraph(html.escape(line), code_style))
                story.append(Spacer(1, 8))
            elif kind == "img2":
                _, paths = block
                left, left_cap, right, right_cap = paths
                row = [
                    _pdf_image(ASSETS / left, width=8.2 * cm),
                    _pdf_image(ASSETS / right, width=8.2 * cm),
                ]
                table = Table([row], colWidths=[8.6 * cm, 8.6 * cm])
                table.setStyle(
                    TableStyle(
                        [
                            ("ALIGN", (0, 0), (-1, -1), "CENTER"),
                            ("VALIGN", (0, 0), (-1, -1), "TOP"),
                            ("LEFTPADDING", (0, 0), (-1, -1), 6),
                            ("RIGHTPADDING", (0, 0), (-1, -1), 6),
                        ]
                    )
                )
                story.append(table)
                story.append(
                    Paragraph(
                        f"{html.escape(left_cap)} · {html.escape(right_cap)}",
                        caption_style,
                    )
                )
        if "image" in section:
            story.append(_pdf_image(ASSETS / section["image"]))
            caption = section.get("image_caption", "")
            if caption:
                story.append(Paragraph(html.escape(caption), caption_style))
        if index < len(SECTIONS) - 1:
            story.append(PageBreak())

    target = DOCS_DIR / "instrukcja.pdf"
    doc = SimpleDocTemplate(
        str(target),
        pagesize=A4,
        topMargin=1.8 * cm,
        bottomMargin=1.6 * cm,
        title=MANUAL_TITLE,
    )
    doc.build(story, onFirstPage=_footer, onLaterPages=_footer)
    print(f"PDF: {target}")


if __name__ == "__main__":
    build_html()
    build_pdf()
