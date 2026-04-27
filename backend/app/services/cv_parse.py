"""Extract plain text from PDF/DOCX uploads."""

from __future__ import annotations

import io
import re
from typing import Any

from docx import Document
from pypdf import PdfReader


def extract_text_from_upload(filename: str, content: bytes) -> str:
    name = filename.lower()
    if name.endswith(".pdf"):
        reader = PdfReader(io.BytesIO(content))
        parts: list[str] = []
        for page in reader.pages:
            t = page.extract_text() or ""
            parts.append(t)
        return re.sub(r"\s+", " ", "\n\n".join(parts)).strip()
    if name.endswith(".docx"):
        doc = Document(io.BytesIO(content))
        return "\n".join(p.text for p in doc.paragraphs if p.text).strip()
    raise ValueError("Unsupported file type. Use .pdf or .docx")


def parse_cv_heuristic(text: str) -> dict[str, Any]:
    """Lightweight structured parse (name, experience, skills)."""
    import uuid

    raw = text.replace("\r\n", "\n").replace("\r", "\n").strip()
    lines = [ln.strip() for ln in raw.split("\n") if ln.strip()]

    name = ""
    for line in lines[:8]:
        if re.search(r"@|http|linkedin|\+?\d[\d\s.-]{8,}", line, re.I):
            continue
        words = line.split()
        if 2 <= len(words) <= 5 and re.match(r"^[A-Za-zÀ-ÿ.'-]+(?:\s+[A-Za-zÀ-ÿ.'-]+)+$", line):
            name = line
            break
    if not name and lines:
        name = lines[0][:80] if not re.search(r"@", lines[0]) else ""

    skills: list[str] = []
    for i, line in enumerate(lines):
        if re.match(r"^(technical\s+)?skills|technologies|stack$", line, re.I):
            for j in range(i + 1, min(i + 20, len(lines))):
                nxt = lines[j]
                if re.match(r"^(experience|employment|education|projects)", nxt, re.I):
                    break
                skills.extend(re.split(r"[,•|·\n;]+", nxt))
            break
    skills = [s.strip() for s in skills if 1 < len(s.strip()) < 80][:40]

    experience: list[dict[str, Any]] = []
    start = next(
        (
            i
            for i, line in enumerate(lines)
            if re.match(r"^(work\s+)?experience|employment(\s+history)?$", line, re.I)
        ),
        -1,
    )
    if start >= 0:
        rest = "\n".join(lines[start + 1 :])
        blocks = [b.strip() for b in re.split(r"\n{2,}", rest) if len(b.strip()) > 20]
        for b in blocks[:8]:
            bl = [x.strip() for x in b.split("\n") if x.strip()]
            if not bl:
                continue
            role, company, desc = bl[0], (bl[1] if len(bl) > 1 else ""), "\n".join(bl[2:] or bl[1:])
            if len(bl) == 1:
                company, desc = "Employer", bl[0]
            experience.append(
                {
                    "id": str(uuid.uuid4()),
                    "company": company or "Employer",
                    "companyLocked": True,
                    "role": role or "Role",
                    "description": desc or b,
                }
            )
    elif raw:
        experience.append(
            {
                "id": str(uuid.uuid4()),
                "company": "—",
                "companyLocked": True,
                "role": "Parsed block",
                "description": raw[:8000],
            }
        )

    return {
        "name": name,
        "experience": experience,
        "skills": skills,
        "rawText": raw,
    }
