const STOPWORDS = new Set(
  `a an the and or but if in on at to for of as is was are were been be
  has have had do does did will would could should may might must can
  this that these those we you your our their them they it its from by
  with about into through during before after above below between under
  again further then once here there when where why how all each both few
  more most other some such no nor not only own same so than too very just
  per including including eg ie etc us ll re ve d s`.split(/\s+/)
);

const TECH_LEXICON = new Set(
  `react angular vue nextjs nodejs node javascript typescript python java kotlin
  swift golang rust c++ c# dotnet asp sql postgresql mysql mongodb redis
  kafka docker kubernetes k8s aws gcp azure terraform ansible jenkins ci cd
  graphql rest api microservices agile scrum jira figma ux ui html css sass
  tailwind webpack vite git github gitlab linux bash powershell ml ai nlp
  pytorch tensorflow pandas numpy spark hadoop elasticsearch opensearch
  spring boot django flask fastapi nestjs express prisma sequelize oauth jwt
  ldap sso cicd devops sre observability prometheus grafana`.split(/\s+/)
);

function tokenize(text) {
  return (
    text
      .toLowerCase()
      .replace(/['']/g, '')
      .match(/[a-z][a-z0-9+#.]*|[0-9]+(?:\+)?/g) || []
  );
}

function detectRole(text) {
  const t = text.trim();
  if (!t) return '';

  const patterns = [
    /(?:job\s*title|position\s*title|role\s*title|opening\s*for)\s*[:#\-–—]\s*([^\n]+)/i,
    /(?:position|role)\s*[:#\-–—]\s*([^\n]+)/i,
    /(?:we\s+(?:are\s+)?(?:seeking|hiring)|looking\s+for)\s+(?:a|an|the)?\s*([A-Za-z0-9][^\n,.;]{2,100})/i,
    /^\s*([A-Z][A-Za-z0-9/+()\-\s]{4,90})\s*(?:\n|\||–|—|-|,)/m,
  ];

  for (const re of patterns) {
    const m = t.match(re);
    if (m?.[1]) {
      const line = m[1].replace(/\s+/g, ' ').trim();
      if (line.length >= 3 && line.length <= 120) return line.replace(/[|•]+$/g, '').trim();
    }
  }

  const first = t.split(/\n/).map((l) => l.trim()).find(Boolean) || '';
  if (first.length >= 8 && first.length <= 90 && !/^responsibilities|^requirements|^about\s+us/i.test(first)) {
    return first.replace(/^[-*•\s]+/, '').trim();
  }

  return '';
}

/**
 * @param {string} text
 * @returns {{ keywords: string[], detectedRole: string }}
 */
export function analyzeJobDescription(text) {
  const raw = text.trim();
  if (!raw) return { keywords: [], detectedRole: '' };

  const detectedRole = detectRole(raw);
  const tokens = tokenize(raw);
  const bigrams = [];
  for (let i = 0; i < tokens.length - 1; i++) {
    const a = tokens[i];
    const b = tokens[i + 1];
    if (a.length + b.length < 5) continue;
    if (STOPWORDS.has(a) || STOPWORDS.has(b)) continue;
    bigrams.push(`${a} ${b}`);
  }

  const score = new Map();

  for (const w of tokens) {
    if (w.length < 3 || STOPWORDS.has(w)) continue;
    let s = 1;
    if (TECH_LEXICON.has(w)) s += 4;
    score.set(w, (score.get(w) || 0) + s);
  }

  for (const bg of bigrams) {
    const [a, b] = bg.split(' ');
    if (TECH_LEXICON.has(a) || TECH_LEXICON.has(b)) {
      score.set(bg, (score.get(bg) || 0) + 5);
    }
  }

  const ranked = [...score.entries()].sort((x, y) => y[1] - x[1]);
  const seen = new Set();
  const keywords = [];
  for (const [k] of ranked) {
    const key = k.toLowerCase();
    const parts = key.split(' ');
    const dup = parts.some((p) => seen.has(p) && parts.length === 1);
    if (dup) continue;
    keywords.push(formatKeyword(k));
    parts.forEach((p) => seen.add(p));
    if (keywords.length >= 28) break;
  }

  return { keywords, detectedRole };
}

function formatKeyword(k) {
  if (k.includes(' ')) {
    return k
      .split(' ')
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');
  }
  const lower = ['api', 'sql', 'ui', 'ux', 'aws', 'gcp', 'ci', 'cd', 'ml', 'ai', 'nlp', 'k8s'];
  if (lower.includes(k)) return k;
  if (k === 'javascript') return 'JavaScript';
  if (k === 'typescript') return 'TypeScript';
  if (k === 'nodejs' || k === 'node') return 'Node.js';
  if (k === 'react') return 'React';
  if (k === 'postgresql') return 'PostgreSQL';
  return k.charAt(0).toUpperCase() + k.slice(1);
}
