import { useDashboard } from '../context/DashboardContext.jsx';
import { OptimizationControls } from './OptimizationControls.jsx';

export function JobDescriptionPanel() {
  const { jobDescription, setJobDescription, jdAnalysis, jdAnalyzing, runJdAnalyze } = useDashboard();

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-sm font-semibold text-canvas-800">Job description</h2>
        <p className="mt-0.5 text-xs text-canvas-500">
          Paste the full posting. Analysis uses the API when available (falls back to a local scan if offline).
        </p>
      </div>

      <div className="relative rounded-2xl border border-canvas-200 bg-white p-1 shadow-soft">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-8 rounded-t-xl bg-gradient-to-b from-canvas-50/90 to-transparent" />
        <label htmlFor="jd-textarea" className="sr-only">
          Job description
        </label>
        <textarea
          id="jd-textarea"
          rows={14}
          value={jobDescription}
          onChange={(e) => setJobDescription(e.target.value)}
          placeholder="Paste responsibilities, requirements, tech stack, seniority, location…"
          className="relative min-h-[280px] w-full resize-y rounded-xl border border-transparent bg-canvas-50/20 px-4 py-3 text-sm leading-relaxed text-canvas-900 outline-none transition placeholder:text-canvas-400 focus:border-accent/30 focus:bg-white focus:ring-2 focus:ring-accent/20"
        />
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-canvas-100 px-3 py-3">
          <p className="text-[11px] text-canvas-400">
            {jobDescription.trim().length > 0
              ? `${jobDescription.trim().split(/\s+/).filter(Boolean).length} words`
              : 'Waiting for text'}
          </p>
          <button
            type="button"
            disabled={!jobDescription.trim() || jdAnalyzing}
            onClick={() => runJdAnalyze()}
            className={`group relative inline-flex items-center gap-2 overflow-hidden rounded-xl bg-gradient-to-r from-accent to-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-md transition hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-40 ${
              jdAnalyzing ? 'animate-pulse' : ''
            }`}
          >
            {jdAnalyzing ? (
              <>
                <Spinner />
                Analyzing…
              </>
            ) : (
              <>
                <SparkIcon />
                Analyze Job Description
              </>
            )}
          </button>
        </div>
      </div>

      {(jdAnalyzing || jdAnalysis) && (
        <div className="rounded-2xl border border-canvas-200 bg-gradient-to-br from-white via-canvas-50/50 to-accent-muted/20 p-5 shadow-soft transition">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg bg-canvas-900 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
              AI-style scan
            </span>
            <span className="text-xs text-canvas-500">Keywords &amp; role hints</span>
          </div>

          <div className="mt-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-canvas-400">Detected job role</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {jdAnalysis?.detectedRole ? (
                <span className="jd-role-reveal inline-flex items-center rounded-xl border border-accent/25 bg-white px-4 py-2 font-display text-base font-semibold text-canvas-900 shadow-sm">
                  {jdAnalysis.detectedRole}
                </span>
              ) : jdAnalyzing ? (
                <span className="h-9 w-48 animate-pulse rounded-xl bg-canvas-200/80" />
              ) : (
                <span className="text-sm text-canvas-500">No clear title line found — try including a &quot;Role:&quot; line.</span>
              )}
            </div>
          </div>

          <div className="mt-5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-canvas-400">Keywords</p>
            {jdAnalyzing && !jdAnalysis ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {Array.from({ length: 12 }).map((_, i) => (
                  <span
                    key={i}
                    className="h-7 w-16 animate-pulse rounded-full bg-canvas-200/70"
                    style={{ animationDelay: `${i * 80}ms` }}
                  />
                ))}
              </div>
            ) : (
              <div className="mt-3 flex flex-wrap gap-2">
                {(jdAnalysis?.keywords || []).map((kw, i) => (
                  <span
                    key={`${kw}-${i}`}
                    className="jd-tag inline-flex items-center rounded-full border border-canvas-200/80 bg-white px-3 py-1 text-xs font-medium text-canvas-800 shadow-sm"
                    style={{ animationDelay: `${i * 40}ms` }}
                  >
                    {kw}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <OptimizationControls />
    </div>
  );
}

function Spinner() {
  return (
    <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path
        className="opacity-90"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
      />
    </svg>
  );
}

function SparkIcon() {
  return (
    <svg className="h-4 w-4 opacity-95" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden>
      <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
    </svg>
  );
}
