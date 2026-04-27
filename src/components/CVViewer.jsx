import { useState } from 'react';
import { useDashboard } from '../context/DashboardContext.jsx';

function SectionLabel({ children }) {
  return (
    <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-canvas-400">{children}</h3>
  );
}

function fieldRing(active, kind, experienceId) {
  if (!active || active.kind !== kind) return '';
  if (kind !== 'skills' && active.experienceId !== experienceId) return '';
  if (active.phase === 'old') return ' ring-4 ring-amber-400/45 ring-offset-2 ring-offset-white';
  if (active.phase === 'reveal' || active.phase === 'applied') return ' ring-4 ring-emerald-400/40 ring-offset-2 ring-offset-white';
  return '';
}

export function CVViewer() {
  const { cvData, setCvData, baseUpdatedAt, updateBaseCv, optimizationRun } = useDashboard();
  const active = optimizationRun.activeStep;
  const lockInputs = optimizationRun.status === 'loading' || optimizationRun.status === 'running';

  if (!cvData) {
    return (
      <div className="flex h-full min-h-[320px] flex-col items-center justify-center rounded-2xl border border-dashed border-canvas-300 bg-white p-8 text-center shadow-soft">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-accent-muted to-canvas-100 text-accent">
          <svg className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z"
            />
          </svg>
        </div>
        <p className="font-display text-lg font-semibold text-canvas-800">CV viewer</p>
        <p className="mt-1 max-w-xs text-sm text-canvas-500">
          Upload a PDF or DOCX on the right. Your structured CV will appear here for editing.
        </p>
      </div>
    );
  }

  const setName = (name) => setCvData((prev) => (prev ? { ...prev, name } : prev));

  const setExperienceField = (id, field, value) => {
    if (field === 'company') return;
    setCvData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        experience: prev.experience.map((row) => (row.id === id ? { ...row, [field]: value } : row)),
      };
    });
  };

  const setSkillsFromString = (raw) => {
    const skills = raw
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    setCvData((prev) => (prev ? { ...prev, skills } : prev));
  };

  const removeSkill = (index) => {
    setCvData((prev) => {
      if (!prev) return prev;
      const skills = prev.skills.filter((_, i) => i !== index);
      return { ...prev, skills };
    });
  };

  const updateSkillAt = (index, value) => {
    setCvData((prev) => {
      if (!prev) return prev;
      const skills = prev.skills.map((s, i) => (i === index ? value : s));
      return { ...prev, skills };
    });
  };

  const addSkill = (value) => {
    const v = value.trim();
    if (!v) return;
    setCvData((prev) => {
      if (!prev) return prev;
      if (prev.skills.includes(v)) return prev;
      return { ...prev, skills: [...prev.skills, v] };
    });
  };

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-canvas-200/80 bg-white shadow-panel">
      <div className="flex shrink-0 flex-wrap items-start justify-between gap-3 border-b border-canvas-100 bg-gradient-to-br from-canvas-50 via-white to-accent-muted/30 px-5 py-4 sm:px-6">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-canvas-400">Structured CV</p>
          <p className="mt-0.5 text-xs text-canvas-500">Employer names are read-only. Edit role, impact, and skills.</p>
        </div>
        <button
          type="button"
          onClick={updateBaseCv}
          disabled={lockInputs}
          className="inline-flex items-center gap-2 rounded-xl bg-canvas-900 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-canvas-800 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <svg className="h-4 w-4 opacity-90" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
          </svg>
          Update Base CV
        </button>
      </div>

      {baseUpdatedAt ? (
        <p className="border-b border-canvas-100 bg-emerald-50/50 px-5 py-1.5 text-[11px] text-emerald-800 sm:px-6">
          Base CV snapshot saved locally — {new Date(baseUpdatedAt).toLocaleString()}
        </p>
      ) : null}

      <div className="min-h-0 flex-1 space-y-8 overflow-y-auto px-5 py-6 sm:px-6">
        <section>
          <SectionLabel>Name</SectionLabel>
          <input
            type="text"
            value={cvData.name}
            onChange={(e) => setName(e.target.value)}
            disabled={lockInputs}
            placeholder="Your full name"
            className="mt-2 w-full rounded-xl border border-canvas-200 bg-white px-4 py-3 font-display text-2xl font-bold tracking-tight text-canvas-900 outline-none ring-accent/25 transition placeholder:text-canvas-300 focus:border-accent focus:ring-2 disabled:cursor-not-allowed disabled:bg-canvas-50"
          />
        </section>

        <section>
          <SectionLabel>Experience</SectionLabel>
          <ul className="mt-3 space-y-4">
            {cvData.experience.map((job) => (
              <li
                key={job.id}
                className={`rounded-2xl border border-canvas-100 bg-canvas-50/40 p-4 shadow-sm ring-1 ring-transparent transition focus-within:border-accent/30 focus-within:ring-accent/15 ${fieldRing(active, 'role', job.id) || fieldRing(active, 'description', job.id)}`}
              >
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="text-[11px] font-medium text-canvas-500">Company (read-only)</label>
                    <div className="mt-1 flex min-h-[42px] items-center rounded-xl border border-dashed border-canvas-200 bg-canvas-100/60 px-3 py-2 text-sm font-semibold text-canvas-700">
                      {job.company || '—'}
                    </div>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-[11px] font-medium text-canvas-500">Role</label>
                    <input
                      type="text"
                      value={job.role}
                      onChange={(e) => setExperienceField(job.id, 'role', e.target.value)}
                      disabled={lockInputs}
                      className="mt-1 w-full rounded-xl border border-canvas-200 bg-white px-3 py-2 text-sm font-medium text-canvas-900 outline-none ring-accent/20 focus:border-accent focus:ring-2 disabled:cursor-not-allowed disabled:bg-canvas-50"
                      placeholder="Job title"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-[11px] font-medium text-canvas-500">Description</label>
                    <textarea
                      value={job.description}
                      onChange={(e) => setExperienceField(job.id, 'description', e.target.value)}
                      disabled={lockInputs}
                      rows={5}
                      className="mt-1 w-full resize-y rounded-xl border border-canvas-200 bg-white px-3 py-2 text-sm leading-relaxed text-canvas-800 outline-none ring-accent/20 focus:border-accent focus:ring-2 disabled:cursor-not-allowed disabled:bg-canvas-50"
                      placeholder="Impact, scope, tools, metrics…"
                    />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className={`rounded-2xl p-1 transition ${fieldRing(active, 'skills', '')}`}>
          <SectionLabel>Skills</SectionLabel>
          <p className="mt-1 text-xs text-canvas-500">Edit inline, remove with ×, or paste a comma / line list below.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {cvData.skills.map((skill, i) => (
              <span
                key={`${skill}-${i}`}
                className="group inline-flex max-w-full items-center gap-1 rounded-full border border-canvas-200 bg-white py-1 pl-3 pr-1 text-xs font-medium text-canvas-800 shadow-sm transition hover:border-accent/40 hover:shadow"
              >
                <input
                  value={skill}
                  onChange={(e) => updateSkillAt(i, e.target.value)}
                  disabled={lockInputs}
                  className="min-w-[4rem] max-w-[200px] border-none bg-transparent p-0 text-xs outline-none focus:ring-0 disabled:cursor-not-allowed"
                  aria-label={`Skill ${i + 1}`}
                />
                <button
                  type="button"
                  disabled={lockInputs}
                  onClick={() => removeSkill(i)}
                  className="flex h-6 w-6 items-center justify-center rounded-full text-canvas-400 transition hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-40"
                  aria-label={`Remove ${skill}`}
                >
                  ×
                </button>
              </span>
            ))}
            <SkillQuickAdd onAdd={addSkill} disabled={lockInputs} />
          </div>
          <textarea
            className="mt-3 min-h-[88px] w-full rounded-xl border border-canvas-200 bg-canvas-50/30 px-3 py-2 font-mono text-xs text-canvas-800 outline-none ring-accent/20 focus:border-accent focus:bg-white focus:ring-2 disabled:cursor-not-allowed disabled:opacity-60"
            placeholder={'One skill per line, or comma-separated e.g.\nReact\nTypeScript, Node.js'}
            value={cvData.skills.join('\n')}
            disabled={lockInputs}
            onChange={(e) => setSkillsFromString(e.target.value)}
          />
        </section>
      </div>
    </div>
  );
}

function SkillQuickAdd({ onAdd, disabled }) {
  const [v, setV] = useState('');
  return (
    <form
      className="inline-flex items-center gap-1 rounded-full border border-dashed border-accent/40 bg-accent-muted/40 px-2 py-1"
      onSubmit={(e) => {
        e.preventDefault();
        if (disabled) return;
        onAdd(v);
        setV('');
      }}
    >
      <input
        value={v}
        onChange={(e) => setV(e.target.value)}
        disabled={disabled}
        placeholder="Add skill"
        className="w-28 border-none bg-transparent text-xs outline-none ring-0 placeholder:text-canvas-400 disabled:cursor-not-allowed"
      />
      <button
        type="submit"
        disabled={disabled}
        className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
      >
        Add
      </button>
    </form>
  );
}
