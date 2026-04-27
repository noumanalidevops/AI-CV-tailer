/**
 * Heuristic CV text → structured JSON. Best-effort; users can fix via manual edit.
 * @param {string} rawText
 * @returns {{ name: string, experience: Array<{id: string, company: string, companyLocked: boolean, role: string, description: string}>, skills: string[] }}
 */
export function parseCvText(rawText) {
  const text = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const name = guessName(lines, text);
  const skills = extractSkills(text, lines);
  const experience = extractExperience(text, lines);

  const hasStructure =
    name.length > 1 ||
    experience.length > 0 ||
    skills.length > 0;

  if (!hasStructure && text.length > 0) {
    return {
      name: '',
      experience: [
        {
          id: uid(),
          company: '—',
          companyLocked: true,
          role: 'Parsed block',
          description: text.slice(0, 8000),
        },
      ],
      skills: [],
    };
  }

  return {
    name,
    experience: experience.map((e) => ({ ...e, companyLocked: true })),
    skills,
  };
}

function uid() {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `id-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function guessName(lines, fullText) {
  if (!lines.length) return '';
  const emailLine = lines.findIndex((l) => /@/.test(l));
  const scan = emailLine >= 0 ? lines.slice(0, emailLine) : lines.slice(0, 5);
  for (const line of scan) {
    if (/@|http|linkedin|github|phone|\+|\d{3}[-.\s]\d{3}/i.test(line)) continue;
    const words = line.split(/\s+/).filter(Boolean);
    if (words.length >= 2 && words.length <= 5 && /^[A-Za-zÀ-ÿ.'-]+(?:\s+[A-Za-zÀ-ÿ.'-]+)+$/.test(line)) {
      return line.replace(/\s+/g, ' ').trim();
    }
  }
  const first = lines[0];
  if (first && first.length < 60 && !/@/.test(first)) return first;
  const m = fullText.match(/^([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)/m);
  return m ? m[1].trim() : '';
}

function extractSkills(text, lines) {
  const idx = lines.findIndex((l) =>
    /^(technical\s+)?skills|core\s+competencies|technologies|stack$/i.test(l)
  );
  if (idx === -1) {
    const m = text.match(/(?:skills|technologies)\s*[:\n]+([^\n]+(?:\n[^\n]+){0,8})/i);
    if (m) return splitSkillList(m[1]);
    return [];
  }
  const buf = [];
  for (let i = idx + 1; i < lines.length; i++) {
    const l = lines[i];
    if (/^(experience|employment|work history|education|projects)/i.test(l)) break;
    buf.push(l);
    if (buf.join(' ').length > 800) break;
  }
  return splitSkillList(buf.join('\n'));
}

function splitSkillList(chunk) {
  return chunk
    .split(/[,•|·\n;]+/g)
    .map((s) => s.trim())
    .filter((s) => s.length > 1 && s.length < 80)
    .slice(0, 40);
}

function extractExperience(text, lines) {
  const start = lines.findIndex((l) =>
    /^(work\s+)?experience|employment(\s+history)?|professional\s+experience$/i.test(l)
  );
  if (start === -1) {
    return fallbackExperienceBlocks(text);
  }
  const end = lines.findIndex(
    (l, i) => i > start && /^(education|skills|projects|certifications|references)/i.test(l)
  );
  const slice = end === -1 ? lines.slice(start + 1) : lines.slice(start + 1, end);
  const joined = slice.join('\n');
  const blocks = splitExperienceBlocks(joined);
  const parsed = blocks.map(parseExperienceBlock).filter(Boolean);
  if (parsed.length) return parsed.map((p) => ({ ...p, id: uid() }));
  return fallbackExperienceBlocks(text);
}

function splitExperienceBlocks(chunk) {
  const parts = chunk.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  if (parts.length >= 2) return parts;
  const byDate = chunk.split(/(?=\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}\b|\b20\d{2}\s*[–—-]\s*(?:Present|Current|Now|20\d{2})\b)/gi);
  return byDate.map((p) => p.trim()).filter((p) => p.length > 15);
}

function parseExperienceBlock(block) {
  const blines = block.split('\n').map((l) => l.trim()).filter(Boolean);
  if (!blines.length) return null;
  let company = '';
  let role = '';
  let description = block;

  const header = blines[0];
  const pipe = header.split(/\s*[|·]\s*/);
  if (pipe.length >= 2) {
    role = pipe[0].trim();
    company = pipe[1].replace(/\s*[–—|,].*$/, '').trim();
  } else if (/ at /i.test(header)) {
    const [r, c] = header.split(/\s+at\s+/i);
    role = (r || '').trim();
    company = (c || '').replace(/\s*[–—|,].*$/, '').trim();
  } else {
    const second = blines[1] || '';
    if (second && second.length < 120) {
      role = header;
      company = second.replace(/\s*[–—|,].*$/, '').trim();
    } else {
      role = header;
      company = inferCompanyFromLine(header);
    }
  }

  if (!company) company = inferCompanyFromLine(header) || 'Employer';
  if (!role) role = 'Role';

  return { company, role, description: blines.slice(1).join('\n') || block };
}

function inferCompanyFromLine(line) {
  const m = line.match(/\b(?:Inc\.|LLC|Ltd\.?|GmbH|Corp\.?|Corporation|Company|Co\.)\b/i);
  if (m) {
    const i = line.indexOf(m[0]);
    const slice = line.slice(0, i + m[0].length).trim();
    const cut = slice.replace(/^[^A-Za-z0-9]+/, '');
    return cut || '';
  }
  return '';
}

function fallbackExperienceBlocks(text) {
  const chunks = text
    .split(/\n{3,}/)
    .map((c) => c.trim())
    .filter((c) => c.length > 40 && c.length < 6000);
  if (!chunks.length) return [];
  return chunks.slice(0, 8).map((description, i) => ({
    id: uid(),
    company: `Employer ${i + 1}`,
    companyLocked: true,
    role: 'Experience',
    description,
  }));
}
