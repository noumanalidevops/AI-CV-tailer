/**
 * Client-side CV optimization (no API). Never mutates company.
 * @typedef {{ addKeywords: boolean, improveDescriptions: boolean, updateSkills: boolean, atsMode: boolean }} OptFlags
 */

/**
 * @param {string} text
 * @param {string[]} keywords
 */
function injectKeywordAlignment(text, keywords) {
  const low = text.toLowerCase();
  const missing = keywords.filter((k) => k && !low.includes(k.toLowerCase())).slice(0, 5);
  if (!missing.length) return text;
  const line = `\n\nAlignment highlights: ${missing.join(', ')}.`;
  return text.endsWith(line.trim()) ? text : text + line;
}

function atsNormalizeDescription(text) {
  return text
    .replace(/[•·▪▸►◆◇]/g, '- ')
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

function improveDescriptionText(text) {
  let t = text;
  const reps = [
    [/\bworked on\b/gi, 'Delivered'],
    [/\bresponsible for\b/gi, 'Owned'],
    [/\bhelped (to )?/gi, 'Partnered to '],
    [/\bduties included\b/gi, 'Scope included'],
    [/\bin charge of\b/gi, 'Led'],
  ];
  for (const [re, to] of reps) t = t.replace(re, to);
  const lines = t.split('\n').map((line) => {
    const s = line.trim();
    if (!s) return '';
    if (/^[-•*]/.test(s)) return s;
    if (s.length > 12 && !/^[A-Z]/.test(s)) return `- ${s.charAt(0).toUpperCase()}${s.slice(1)}`;
    return s.startsWith('-') ? s : `- ${s}`;
  });
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/**
 * @param {string} role
 * @param {string} jdRole
 * @param {string[]} keywords
 * @param {OptFlags} opts
 */
function enrichRole(role, jdRole, keywords, opts) {
  let r = (role || '').trim();
  if (!r) return r;
  if (opts.atsMode) {
    r = r.replace(/[^\w\s\-+./|&]/g, '').replace(/\s+/g, ' ').trim();
  }
  if (opts.improveDescriptions) {
    r = r
      .split(/\s+/)
      .map((w) => (w.length ? w[0].toUpperCase() + w.slice(1).toLowerCase() : ''))
      .join(' ');
  }
  const add = [];
  if (opts.addKeywords && keywords.length) {
    const low = r.toLowerCase();
    for (const k of keywords) {
      if (!k || low.includes(k.toLowerCase())) continue;
      add.push(k);
      if (add.length >= 3) break;
    }
  }
  if (add.length) r = `${r} · ${add.join(' · ')}`;
  if (opts.improveDescriptions && jdRole) {
    const hint = jdRole.trim().slice(0, 56);
    if (hint && !r.toLowerCase().includes(hint.slice(0, 10).toLowerCase())) {
      r = `${r} — ${hint}`;
    }
  }
  return r.slice(0, 160);
}

/**
 * @param {{ name: string, experience: Array<{id: string, company: string, role: string, description: string}>, skills: string[] }} cv
 * @param {OptFlags} opts
 * @param {{ keywords: string[], detectedRole: string }} jd
 */
export function computeOptimizedCv(cv, opts, jd) {
  const keywords = jd?.keywords?.length ? jd.keywords : [];
  const jdRole = jd?.detectedRole || '';

  const out = structuredClone(cv);
  for (const exp of out.experience) {
    let d = exp.description || '';
    if (opts.atsMode) d = atsNormalizeDescription(d);
    if (opts.improveDescriptions) d = improveDescriptionText(d);
    if (opts.addKeywords && keywords.length) d = injectKeywordAlignment(d, keywords);
    exp.description = d;

    if (opts.addKeywords || opts.improveDescriptions || opts.atsMode) {
      exp.role = enrichRole(exp.role, jdRole, keywords, opts);
    }
  }

  if (opts.updateSkills && keywords.length) {
    const seen = new Set(out.skills.map((s) => s.toLowerCase()));
    for (const k of keywords) {
      const key = k.trim();
      if (!key || seen.has(key.toLowerCase())) continue;
      out.skills.push(key);
      seen.add(key.toLowerCase());
      if (out.skills.length > 48) break;
    }
  }

  return out;
}

/**
 * @param {{ experience: Array<{id: string, company: string, role: string, description: string}>, skills: string[] }} before
 * @param {{ experience: Array<{id: string, company: string, role: string, description: string}>, skills: string[] }} after
 */
export function diffOptimizationSteps(before, after) {
  /** @type {Array<{ id: string, kind: 'role'|'description'|'skills', experienceId?: string, label: string, before: string, after: string, afterSkills?: string[] }>} */
  const steps = [];
  let n = 0;
  const push = (step) => steps.push({ id: `step-${++n}`, ...step });

  for (let i = 0; i < before.experience.length; i++) {
    const a = before.experience[i];
    const b = after.experience[i];
    if (!b || a.id !== b.id) continue;
    if (a.role !== b.role) {
      push({
        kind: 'role',
        experienceId: a.id,
        label: `Role — ${a.company || 'Experience'}`,
        before: a.role,
        after: b.role,
      });
    }
    if (a.description !== b.description) {
      push({
        kind: 'description',
        experienceId: a.id,
        label: `Description — ${a.company || 'Experience'}`,
        before: a.description,
        after: b.description,
      });
    }
  }

  const skBefore = before.skills.join(', ');
  const skAfter = after.skills.join(', ');
  if (skBefore !== skAfter) {
    push({
      kind: 'skills',
      label: 'Skills',
      before: skBefore || '(none)',
      after: skAfter || '(none)',
      afterSkills: [...after.skills],
    });
  }

  return steps;
}

/**
 * Apply one optimization step onto CV (company untouched).
 * @param {{ experience: Array<{id: string, role: string, description: string}>, skills: string[] }} cv
 * @param {{ kind: string, experienceId?: string, after: string, afterSkills?: string[] }} step
 */
export function applyOptimizationStep(cv, step) {
  const out = structuredClone(cv);
  if (step.kind === 'skills' && step.afterSkills) {
    out.skills = [...step.afterSkills];
    return out;
  }
  if (!step.experienceId) return out;
  out.experience = out.experience.map((row) => {
    if (row.id !== step.experienceId) return row;
    if (step.kind === 'role') return { ...row, role: step.after };
    if (step.kind === 'description') return { ...row, description: step.after };
    return row;
  });
  return out;
}
