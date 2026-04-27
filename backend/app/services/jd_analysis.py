"""Heuristic job description analysis (keywords + role line)."""

from __future__ import annotations

import re
from typing import Any

STOPWORDS = frozenset(
    """a an the and or but if in on at to for of as is was are were been be
    has have had do does did will would could should may might must can
    this that these those we you your our their them they it its from by
    with about into through during before after above below between under
    again further then once here there when where why how all each both few
    more most other some such no nor not only own same so than too very just
    per including eg ie etc us ll re ve d s""".split()
)

TECH_LEXICON = frozenset(
    """react angular vue nextjs nodejs node javascript typescript python java kotlin
    swift golang rust c++ c# dotnet asp sql postgresql mysql mongodb redis
    kafka docker kubernetes k8s aws gcp azure terraform ansible jenkins ci cd
    graphql rest api microservices agile scrum jira figma ux ui html css sass
    tailwind webpack vite git github gitlab linux bash powershell ml ai nlp
    pytorch tensorflow pandas numpy spark hadoop elasticsearch opensearch
    spring boot django flask fastapi nestjs express prisma sequelize oauth jwt
    ldap sso cicd devops sre observability prometheus grafana""".split()
)


def _tokenize(text: str) -> list[str]:
    t = text.lower().replace("'", "")
    return re.findall(r"[a-z][a-z0-9+#.]*|[0-9]+(?:\+)?", t)


def _detect_role(text: str) -> str:
    t = text.strip()
    if not t:
        return ""
    patterns = [
        r"(?:job\s*title|position\s*title|role\s*title|opening\s*for)\s*[:#\-–—]\s*([^\n]+)",
        r"(?:position|role)\s*[:#\-–—]\s*([^\n]+)",
        r"(?:we\s+(?:are\s+)?(?:seeking|hiring)|looking\s+for)\s+(?:a|an|the)?\s*([A-Za-z0-9][^\n,.;]{2,100})",
        r"^\s*([A-Z][A-Za-z0-9/+()\-\s]{4,90})\s*(?:\n|\||–|—|-|,)",
    ]
    for pat in patterns:
        m = re.search(pat, t, re.I | re.M)
        if m and m.group(1):
            line = " ".join(m.group(1).split()).strip()
            if 3 <= len(line) <= 120:
                return re.sub(r"[|•]+$", "", line).strip()
    first = next((x.strip() for x in t.split("\n") if x.strip()), "")
    if 8 <= len(first) <= 90 and not re.match(
        r"^responsibilities|^requirements|^about\s+us", first, re.I
    ):
        return re.sub(r"^[-*•\s]+", "", first).strip()
    return ""


def analyze_job_description(text: str) -> dict[str, Any]:
    raw = text.strip()
    if not raw:
        return {"keywords": [], "detected_role": ""}

    detected_role = _detect_role(raw)
    tokens = _tokenize(raw)
    bigrams: list[str] = []
    for i in range(len(tokens) - 1):
        a, b = tokens[i], tokens[i + 1]
        if len(a) + len(b) < 5 or a in STOPWORDS or b in STOPWORDS:
            continue
        bigrams.append(f"{a} {b}")

    score: dict[str, float] = {}
    for w in tokens:
        if len(w) < 3 or w in STOPWORDS:
            continue
        s = 1.0 + (4.0 if w in TECH_LEXICON else 0.0)
        score[w] = score.get(w, 0.0) + s

    for bg in bigrams:
        a, _, b = bg.partition(" ")
        if a in TECH_LEXICON or b in TECH_LEXICON:
            score[bg] = score.get(bg, 0.0) + 5.0

    ranked = sorted(score.items(), key=lambda x: x[1], reverse=True)
    seen: set[str] = set()
    keywords: list[str] = []
    for k, _ in ranked:
        key = k.lower()
        parts = key.split()
        dup = any(p in seen for p in parts) and len(parts) == 1
        if dup:
            continue
        keywords.append(_format_keyword(k))
        seen.update(parts)
        if len(keywords) >= 28:
            break

    return {"keywords": keywords, "detected_role": detected_role}


def _format_keyword(k: str) -> str:
    if " " in k:
        return " ".join(w[:1].upper() + w[1:].lower() if w else w for w in k.split())
    lower = {"api", "sql", "ui", "ux", "aws", "gcp", "ci", "cd", "ml", "ai", "nlp", "k8s"}
    if k.lower() in lower:
        return k.upper() if len(k) <= 3 else k
    specials = {
        "javascript": "JavaScript",
        "typescript": "TypeScript",
        "nodejs": "Node.js",
        "node": "Node.js",
        "react": "React",
        "postgresql": "PostgreSQL",
    }
    return specials.get(k.lower(), k[0].upper() + k[1:] if k else k)
