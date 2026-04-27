"""Mirror of frontend optimization rules; never changes company."""

from __future__ import annotations

import re
from copy import deepcopy
from typing import Any


def _inject_keywords(text: str, keywords: list[str]) -> str:
    low = text.lower()
    missing = [k for k in keywords if k and k.lower() not in low][:5]
    if not missing:
        return text
    line = f"\n\nAlignment highlights: {', '.join(missing)}."
    return text if text.rstrip().endswith(line.strip()) else text + line


def _ats_normalize(text: str) -> str:
    t = re.sub(r"[•·▪▸►◆◇]", "- ", text)
    t = t.replace("\u00a0", " ")
    t = re.sub(r"[ \t]+\n", "\n", t)
    t = re.sub(r"\n{3,}", "\n\n", t)
    t = re.sub(r"[ \t]{2,}", " ", t)
    return t.strip()


def _improve_description(text: str) -> str:
    t = text
    reps = [
        (r"\bworked on\b", "Delivered"),
        (r"\bresponsible for\b", "Owned"),
        (r"\bhelped (to )?", "Partnered to "),
        (r"\bduties included\b", "Scope included"),
        (r"\bin charge of\b", "Led"),
    ]
    for pat, rep in reps:
        t = re.sub(pat, rep, t, flags=re.I)
    out_lines: list[str] = []
    for line in t.split("\n"):
        s = line.strip()
        if not s:
            out_lines.append("")
            continue
        if re.match(r"^[-•*]", s):
            out_lines.append(s)
        elif len(s) > 12 and not re.match(r"^[A-Z]", s):
            out_lines.append(f"- {s[0].upper()}{s[1:]}")
        else:
            out_lines.append(s if s.startswith("-") else f"- {s}")
    return re.sub(r"\n{3,}", "\n\n", "\n".join(out_lines)).strip()


def _enrich_role(role: str, jd_role: str, keywords: list[str], opts: dict[str, bool]) -> str:
    r = (role or "").strip()
    if not r:
        return r
    if opts.get("ats_mode"):
        r = re.sub(r"[^\w\s\-+./|&]", "", r)
        r = re.sub(r"\s+", " ", r).strip()
    if opts.get("improve_descriptions"):
        r = " ".join(
            (w[0].upper() + w[1:].lower()) if w else w for w in r.split()
        )
    add: list[str] = []
    if opts.get("add_keywords") and keywords:
        low = r.lower()
        for k in keywords:
            if not k or k.lower() in low:
                continue
            add.append(k)
            if len(add) >= 3:
                break
    if add:
        r = f"{r} · {' · '.join(add)}"
    if opts.get("improve_descriptions") and jd_role:
        hint = jd_role.strip()[:56]
        if hint and hint[:10].lower() not in r.lower():
            r = f"{r} — {hint}"
    return r[:160]


def compute_optimized_cv(cv: dict[str, Any], opts: dict[str, bool], jd: dict[str, Any]) -> dict[str, Any]:
    keywords = jd.get("keywords") or []
    jd_role = jd.get("detected_role") or ""
    out = deepcopy(cv)
    for exp in out.get("experience") or []:
        d = exp.get("description") or ""
        if opts.get("ats_mode"):
            d = _ats_normalize(d)
        if opts.get("improve_descriptions"):
            d = _improve_description(d)
        if opts.get("add_keywords") and keywords:
            d = _inject_keywords(d, keywords)
        exp["description"] = d
        if opts.get("add_keywords") or opts.get("improve_descriptions") or opts.get("ats_mode"):
            exp["role"] = _enrich_role(exp.get("role") or "", jd_role, keywords, opts)
    if opts.get("update_skills") and keywords:
        skills = list(out.get("skills") or [])
        seen = {s.lower() for s in skills}
        for k in keywords:
            key = (k or "").strip()
            if not key or key.lower() in seen:
                continue
            skills.append(key)
            seen.add(key.lower())
            if len(skills) > 48:
                break
        out["skills"] = skills
    return out


def diff_optimization_steps(before: dict[str, Any], after: dict[str, Any]) -> list[dict[str, Any]]:
    """Human-readable change list for step-by-step UI (matches frontend `diffOptimizationSteps`)."""
    steps: list[dict[str, Any]] = []
    n = 0

    def push(**kw: Any) -> None:
        nonlocal n
        n += 1
        steps.append({"id": f"step-{n}", **kw})

    after_exp = {e.get("id"): e for e in after.get("experience") or [] if e.get("id")}
    for a in before.get("experience") or []:
        aid = a.get("id")
        if not aid:
            continue
        b = after_exp.get(aid)
        if not b:
            continue
        company = (a.get("company") or "").strip() or "Experience"
        if a.get("role") != b.get("role"):
            push(
                kind="role",
                experienceId=aid,
                label=f"Role — {company}",
                before=a.get("role") or "",
                after=b.get("role") or "",
            )
        if a.get("description") != b.get("description"):
            push(
                kind="description",
                experienceId=aid,
                label=f"Description — {company}",
                before=a.get("description") or "",
                after=b.get("description") or "",
            )

    sk_before = ", ".join(before.get("skills") or [])
    sk_after = ", ".join(after.get("skills") or [])
    if sk_before != sk_after:
        push(
            kind="skills",
            label="Skills",
            before=sk_before or "(none)",
            after=sk_after or "(none)",
            afterSkills=list(after.get("skills") or []),
        )

    return steps
