"""PDF resume generator using ReportLab.

Produces a 1-page US Letter PDF matching Erven's resume layout:
Times serif fonts, centered header, section underlines, bullet indentation.
"""

from io import BytesIO

from reportlab.lib.pagesizes import letter
from reportlab.lib.units import inch
from reportlab.pdfbase.pdfmetrics import stringWidth
from reportlab.pdfgen.canvas import Canvas

# Page geometry
PAGE_W, PAGE_H = letter  # 612 x 792 pt
MARGIN = 72  # 1 inch
CONTENT_W = PAGE_W - 2 * MARGIN

# Font specs
FONT_NAME_BOLD = "Times-Bold"
FONT_ROMAN = "Times-Roman"
FONT_ITALIC = "Times-Italic"

# Size specs
SIZE_NAME = 20
SIZE_CONTACT = 10
SIZE_SECTION = 12
SIZE_ORG = 10.5
SIZE_BULLET = 10

# Spacing
LINE_SPACING = 13.5
SECTION_GAP = 8
BULLET_INDENT = 12
BULLET_CHAR = "\u2022"
BULLET_TEXT_OFFSET = 8  # space after bullet char


def _draw_centered(c: Canvas, text: str, y: float, font: str, size: float):
    """Draw text centered on the page."""
    c.setFont(font, size)
    x = PAGE_W / 2
    c.drawCentredString(x, y, text)


def _draw_left_right(
    c: Canvas,
    left_text: str,
    right_text: str,
    y: float,
    left_font: str,
    right_font: str,
    size: float,
):
    """Draw left-aligned and right-aligned text on the same line."""
    c.setFont(left_font, size)
    c.drawString(MARGIN, y, left_text)
    if right_text:
        c.setFont(right_font, size)
        c.drawRightString(PAGE_W - MARGIN, y, right_text)


def _wrap_text(text: str, font: str, size: float, max_width: float):
    """Word-wrap text to fit within max_width. Returns list of lines."""
    words = text.split()
    if not words:
        return [""]

    lines = []
    current_line = words[0]

    for word in words[1:]:
        test = current_line + " " + word
        if stringWidth(test, font, size) <= max_width:
            current_line = test
        else:
            lines.append(current_line)
            current_line = word

    lines.append(current_line)
    return lines


def _draw_section_header(c: Canvas, title: str, y: float) -> float:
    """Draw a section header with underline. Returns new y position."""
    c.setFont(FONT_NAME_BOLD, SIZE_SECTION)
    c.drawString(MARGIN, y, title.upper())
    # Horizontal rule underneath
    rule_y = y - 3
    c.setLineWidth(0.5)
    c.line(MARGIN, rule_y, PAGE_W - MARGIN, rule_y)
    return rule_y - LINE_SPACING


def _draw_bullet(c: Canvas, text: str, y: float) -> float:
    """Draw a bullet point with word wrapping. Returns new y position."""
    bullet_x = MARGIN + BULLET_INDENT
    text_x = bullet_x + stringWidth(BULLET_CHAR + " ", FONT_ROMAN, SIZE_BULLET)
    max_text_w = (PAGE_W - MARGIN) - text_x

    # Check if this is a skills line with bold category
    colon_idx = text.find(":")
    if colon_idx > 0 and colon_idx < 40:
        # Could be a skills line like "Programming Languages: Python, ..."
        category = text[: colon_idx + 1]
        values = text[colon_idx + 1 :]

        # Measure category width
        cat_w = stringWidth(category, FONT_NAME_BOLD, SIZE_BULLET)
        val_max_w = max_text_w - cat_w

        # Wrap the values portion
        val_lines = _wrap_text(values.strip(), FONT_ROMAN, SIZE_BULLET, val_max_w)

        # First line: bullet + bold category + roman values
        c.setFont(FONT_ROMAN, SIZE_BULLET)
        c.drawString(bullet_x, y, BULLET_CHAR)
        c.setFont(FONT_NAME_BOLD, SIZE_BULLET)
        c.drawString(text_x, y, category)
        c.setFont(FONT_ROMAN, SIZE_BULLET)
        c.drawString(text_x + cat_w + 2, y, val_lines[0] if val_lines else "")
        y -= LINE_SPACING

        # Continuation lines for values
        for line in val_lines[1:]:
            c.setFont(FONT_ROMAN, SIZE_BULLET)
            c.drawString(text_x, y, line)
            y -= LINE_SPACING

        return y

    # Regular bullet -- wrap full text
    lines = _wrap_text(text, FONT_ROMAN, SIZE_BULLET, max_text_w)

    # First line with bullet character
    c.setFont(FONT_ROMAN, SIZE_BULLET)
    c.drawString(bullet_x, y, BULLET_CHAR)
    c.drawString(text_x, y, lines[0])
    y -= LINE_SPACING

    # Continuation lines aligned with text start
    for line in lines[1:]:
        c.drawString(text_x, y, line)
        y -= LINE_SPACING

    return y


def _draw_entry(c: Canvas, entry: dict, y: float, is_project: bool = False) -> float:
    """Draw a single entry (experience, education, project). Returns new y."""
    org = entry.get("org")
    location = entry.get("location")
    role = entry.get("role")
    dates = entry.get("dates")
    bullets = entry.get("bullets", [])

    # Org / Location line
    if org:
        if is_project and "|" in org:
            # Project: "Name | Tech Stack" -- bold name, italic tech
            parts = org.split("|", 1)
            proj_name = parts[0].strip()
            tech_stack = parts[1].strip() if len(parts) > 1 else ""

            c.setFont(FONT_NAME_BOLD, SIZE_ORG)
            name_w = stringWidth(proj_name + " | ", FONT_NAME_BOLD, SIZE_ORG)
            c.drawString(MARGIN, y, proj_name + " | ")
            c.setFont(FONT_ITALIC, SIZE_ORG)
            c.drawString(MARGIN + name_w, y, tech_stack)
        else:
            _draw_left_right(
                c,
                org,
                location or "",
                y,
                FONT_NAME_BOLD,
                FONT_ROMAN,
                SIZE_ORG,
            )
        y -= LINE_SPACING

    # Role / Dates line
    if role:
        _draw_left_right(c, role, dates or "", y, FONT_ITALIC, FONT_ITALIC, SIZE_ORG)
        y -= LINE_SPACING

    # Bullets
    for bullet in bullets:
        y = _draw_bullet(c, bullet, y)

    return y


def generate_resume_pdf(data: dict) -> bytes:
    """Generate a 1-page PDF resume from structured data.

    Args:
        data: Dict with keys 'name', 'contact', 'sections'.
              Each section has 'title' and 'entries'.

    Returns:
        Raw PDF bytes.
    """
    buf = BytesIO()
    c = Canvas(buf, pagesize=letter)

    y = PAGE_H - MARGIN

    # --- Name ---
    name = data.get("name", "")
    _draw_centered(c, name, y, FONT_NAME_BOLD, SIZE_NAME)
    y -= SIZE_NAME + 4

    # --- Contact line ---
    contact = data.get("contact", "")
    if contact:
        _draw_centered(c, contact, y, FONT_ROMAN, SIZE_CONTACT)
        y -= SIZE_CONTACT + SECTION_GAP

    # --- Sections ---
    sections = data.get("sections", [])
    is_projects = False

    for section in sections:
        title = section.get("title", "")
        entries = section.get("entries", [])
        is_projects = "PROJECT" in title.upper()

        # Section header with underline
        y = _draw_section_header(c, title, y)

        for entry in entries:
            y = _draw_entry(c, entry, y, is_project=is_projects)

        # Small gap between sections
        y -= 2

    c.save()
    return buf.getvalue()
