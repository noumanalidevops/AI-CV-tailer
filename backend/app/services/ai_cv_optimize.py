"""OpenAI-powered CV optimization: ATS alignment, JD keywords, bullet rewrites.

Company names are always restored from the input JSON and never taken from the model.
"""

from __future__ import annotations

import json
import logging
from copy import deepcopy
from typing import Any

from app.config import get_settings
from app.services.cv_optimize import compute_optimized_cv, diff_optimization_steps
from app.services.jd_analysis import analyze_job_description

logger = logging.getLogger(__name__)


def _merge_ai_slice(original: dict[str, Any], ai: dict[str, Any], opts: dict[str, bool]) -> dict[str, Any]:
    """Apply only safe fields from the model; lock identity and company fields."""
    out = deepcopy(original)
    ai_exp = {e.get("id"): e for e in (ai.get("experience") or []) if e.get("id")}
    may_edit_exp = bool(
        opts.get("improve_descriptions") or opts.get("add_keywords") or opts.get("ats_mode")
    )

    new_experience: list[dict[str, Any]] = []
    for exp in out.get("experience") or []:
        eid = exp.get("id")
        patch = ai_exp.get(eid) if eid else None
        if patch and may_edit_exp:
            if "role" in patch and patch["role"] is not None:
                exp["role"] = str(patch["role"]).strip()
            if "description" in patch and patch["description"] is not None:
                exp["description"] = str(patch["description"]).strip()
        exp["company"] = exp.get("company") or ""
        new_experience.append(exp)
    out["experience"] = new_experience

    if opts.get("update_skills") and isinstance(ai.get("skills"), list):
        skills = [str(s).strip() for s in ai["skills"] if str(s).strip()]
        out["skills"] = skills[:64]
    return out


def _build_system_prompt() -> str:
    return """You are an expert technical resume editor and ATS (applicant tracking system) specialist.

Hard rules:
1) Output MUST be a single JSON object only, no markdown or commentary.
2) You will receive a JSON schema for your answer. Each experience item has an "id" — you MUST return the same ids. Do NOT include "company" in your output.
3) NEVER change, rephrase, abbreviate, or "correct" employer or organization names. You will not receive company names in your output fields; do not try to infer them.
4) Write for ATS: plain text, standard punctuation, consistent bullet style (lines may start with "- "). No tables, icons, or unusual Unicode bullets.
5) Weave job-description relevance into bullets naturally (metrics, scope, tools) — no keyword stuffing or a fake "keyword" footer.
6) Strong action verbs, quantified outcomes where plausible without inventing false metrics; do not fabricate employers, degrees, or job titles at companies.

Your JSON must use these keys:
- "experience": array of { "id": string, "role": string, "description": string }
- "skills": array of strings (only if asked to update skills in the user message)"""


def _build_user_message(
    cv: dict[str, Any],
    job_description: str,
    jd_analysis: dict[str, Any],
    opts: dict[str, bool],
) -> str:
    flags = []
    if opts.get("add_keywords"):
        flags.append("add_keywords: weave relevant JD terms naturally into role lines and bullet text.")
    else:
        flags.append("add_keywords: false — do not target JD terminology beyond normal good writing.")
    if opts.get("improve_descriptions"):
        flags.append("improve_descriptions: rewrite bullets for clarity, impact, and strong verbs.")
    else:
        flags.append("improve_descriptions: false — keep description text as close to the original as possible; only minimal ATS-safe formatting if ats_mode is true.")
    if opts.get("update_skills"):
        flags.append("update_skills: true — return a merged skills list: keep existing skills, add JD-relevant items not already present, dedupe case-insensitively, cap length ~40 items.")
    else:
        flags.append("update_skills: false — omit the \"skills\" key entirely from your JSON.")
    if opts.get("ats_mode"):
        flags.append(
            "ats_mode: true — simple structure, replace fancy bullets with '- ', collapse excessive whitespace, avoid special symbols."
        )
    else:
        flags.append("ats_mode: false")

    exp_stub = [
        {"id": e.get("id"), "role": e.get("role"), "description": e.get("description")}
        for e in cv.get("experience") or []
        if e.get("id")
    ]

    payload = {
        "instructions": flags,
        "job_description": job_description.strip(),
        "jd_keywords": jd_analysis.get("keywords") or [],
        "detected_role": jd_analysis.get("detected_role") or "",
        "current_cv_experience_and_skills": {
            "experience": exp_stub,
            "skills": list(cv.get("skills") or []),
        },
    }
    return json.dumps(payload, ensure_ascii=False)


def _call_openai(system_prompt: str, user_message: str) -> dict[str, Any]:
    from openai import OpenAI

    settings = get_settings()
    if not settings.openai_api_key:
        raise RuntimeError("OPENAI_API_KEY is not configured")

    client = OpenAI(api_key=settings.openai_api_key)
    completion = client.chat.completions.create(
        model=settings.openai_model,
        temperature=0.35,
        response_format={"type": "json_object"},
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_message},
        ],
    )
    raw = completion.choices[0].message.content or "{}"
    return json.loads(raw)


def optimize_cv(
    cv: dict[str, Any],
    job_description: str,
    options: dict[str, bool],
) -> tuple[dict[str, Any], list[dict[str, Any]], bool]:
    """
    Optimize CV for a job description.

    Returns:
        (optimized_cv_dict, change_steps, used_openai)
    """
    jd = analyze_job_description(job_description)
    snapshot_before = deepcopy(cv)
    if not any(options.values()):
        return deepcopy(cv), [], False

    settings = get_settings()
    if settings.openai_api_key:
        try:
            system_prompt = _build_system_prompt()
            user_message = _build_user_message(cv, job_description, jd, options)
            ai = _call_openai(system_prompt, user_message)
            merged = _merge_ai_slice(cv, ai, options)
            changes = diff_optimization_steps(snapshot_before, merged)
            return merged, changes, True
        except Exception as e:
            logger.warning("OpenAI optimization failed, using heuristic fallback: %s", e)

    out = compute_optimized_cv(deepcopy(cv), options, jd)
    changes = diff_optimization_steps(snapshot_before, out)
    return out, changes, False
