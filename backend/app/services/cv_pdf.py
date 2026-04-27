"""Render structured CV JSON to a clean, ATS-friendly PDF (ReportLab)."""

from __future__ import annotations

import re
from io import BytesIO
from typing import Any

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import HRFlowable, Paragraph, SimpleDocTemplate, Spacer


def _esc_xml(s: str) -> str:
    return (
        (s or "")
        .replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
    )


def _bullet_lines(text: str) -> list[str]:
    lines: list[str] = []
    for raw in (text or "").splitlines():
        s = raw.strip()
        if not s:
            continue
        s = re.sub(r"^[•·▪▸►◆◇\-\*]\s*", "", s)
        lines.append(s)
    return lines if lines else [""]


def render_cv_pdf_bytes(cv: dict[str, Any]) -> bytes:
    """Build a professional single-column PDF from CV JSON."""
    buf = BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=A4,
        leftMargin=22 * mm,
        rightMargin=22 * mm,
        topMargin=18 * mm,
        bottomMargin=20 * mm,
        title="CV",
    )

    styles = getSampleStyleSheet()
    title = ParagraphStyle(
        "CVTitle",
        parent=styles["Heading1"],
        fontName="Helvetica-Bold",
        fontSize=20,
        leading=24,
        textColor=colors.HexColor("#111827"),
        spaceAfter=6,
    )
    subtitle = ParagraphStyle(
        "CVSubtitle",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=9,
        leading=12,
        textColor=colors.HexColor("#6b7280"),
        spaceAfter=16,
    )
    section = ParagraphStyle(
        "CVSection",
        parent=styles["Heading2"],
        fontName="Helvetica-Bold",
        fontSize=11,
        leading=14,
        textColor=colors.HexColor("#1f2937"),
        spaceBefore=14,
        spaceAfter=8,
        borderPadding=0,
    )
    company = ParagraphStyle(
        "CVCompany",
        parent=styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=10.5,
        leading=13,
        textColor=colors.HexColor("#111827"),
        spaceAfter=2,
    )
    role = ParagraphStyle(
        "CVRole",
        parent=styles["Normal"],
        fontName="Helvetica-Oblique",
        fontSize=10,
        leading=13,
        textColor=colors.HexColor("#374151"),
        spaceAfter=6,
    )
    body = ParagraphStyle(
        "CVBody",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=10,
        leading=14,
        textColor=colors.HexColor("#1f2937"),
        spaceAfter=3,
    )
    skill = ParagraphStyle(
        "CVSkill",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=10,
        leading=14,
        textColor=colors.HexColor("#1f2937"),
    )

    story: list[Any] = []
    name = _esc_xml(str(cv.get("name") or "Professional CV").strip() or "Professional CV")
    story.append(Paragraph(name, title))
    story.append(Paragraph("Curriculum vitae — tailored summary", subtitle))
    line_w = A4[0] - 44 * mm
    story.append(HRFlowable(width=line_w, thickness=0.5, color=colors.HexColor("#e5e7eb")))
    story.append(Spacer(1, 10))

    experience = cv.get("experience") or []
    if experience:
        story.append(Paragraph("Experience", section))
        for i, exp in enumerate(experience):
            comp = _esc_xml(str(exp.get("company") or "").strip() or "Organization")
            role_txt = _esc_xml(str(exp.get("role") or "").strip())
            story.append(Paragraph(comp, company))
            if role_txt:
                story.append(Paragraph(role_txt, role))

            desc = str(exp.get("description") or "")
            bullets = _bullet_lines(desc)
            for b in bullets:
                story.append(Paragraph(f"- {_esc_xml(b)}", body))
            if i < len(experience) - 1:
                story.append(Spacer(1, 10))

    skills = [str(s).strip() for s in (cv.get("skills") or []) if str(s).strip()]
    if skills:
        story.append(Paragraph("Skills", section))
        skill_text = _esc_xml(" · ".join(skills))
        story.append(Paragraph(skill_text, skill))

    doc.build(story)
    return buf.getvalue()
