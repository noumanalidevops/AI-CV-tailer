import { useDashboard } from '../context/DashboardContext.jsx';

export function OptimizationControls() {
  const {
    cvData,
    optimizationOpts,
    setOptimizationOpts,
    optimizationRun,
    startOptimization,
  } = useDashboard();

  const busy = optimizationRun.status === 'loading' || optimizationRun.status === 'running';
  const rows = [
    { key: 'addKeywords', label: 'Add keywords', hint: 'Weave JD keywords into descriptions' },
    { key: 'improveDescriptions', label: 'Improve descriptions', hint: 'Stronger verbs & structure' },
    { key: 'updateSkills', label: 'Update skills', hint: 'Merge detected JD skills' },
    { key: 'atsMode', label: 'ATS optimization mode', hint: 'Cleaner bullets & safer characters' },
  ];

  return (
    <div className="rounded-2xl border border-canvas-200 bg-gradient-to-b from-white to-canvas-50/80 p-4 shadow-soft sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-sm font-semibold text-canvas-800">Optimization controls</h3>
          <p className="mt-0.5 max-w-md text-xs text-canvas-500">
            Company names are never modified. Only role wording, descriptions, and skills change — watch the live
            replay on the left.
          </p>
        </div>
        {optimizationRun.status === 'running' ? (
          <span className="rounded-full bg-accent-muted px-2.5 py-1 text-[11px] font-semibold text-accent">
            Step {optimizationRun.stepIndex + 1} / {optimizationRun.totalSteps}
          </span>
        ) : null}
      </div>

      <ul className="mt-4 space-y-2">
        {rows.map((row) => (
          <li key={row.key}>
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-transparent p-2 transition hover:border-canvas-200 hover:bg-white">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 rounded border-canvas-300 text-accent focus:ring-accent"
                checked={!!optimizationOpts[row.key]}
                disabled={busy}
                onChange={() =>
                  setOptimizationOpts((o) => ({
                    ...o,
                    [row.key]: !o[row.key],
                  }))
                }
              />
              <span>
                <span className="text-sm font-medium text-canvas-800">{row.label}</span>
                <span className="mt-0.5 block text-[11px] text-canvas-500">{row.hint}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>

      {optimizationRun.status === 'error' && optimizationRun.message ? (
        <p className="mt-3 text-xs font-medium text-red-600" role="alert">
          {optimizationRun.message}
        </p>
      ) : null}
      {optimizationRun.status === 'complete' && optimizationRun.message ? (
        <p className="mt-3 text-xs text-canvas-600">{optimizationRun.message}</p>
      ) : null}

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={!cvData || busy}
          onClick={() => startOptimization()}
          className="inline-flex min-h-[44px] min-w-[180px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-accent px-5 py-2.5 text-sm font-semibold text-white shadow-md transition hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-45"
        >
          {optimizationRun.status === 'loading' ? (
            <>
              <Spinner />
              Preparing…
            </>
          ) : optimizationRun.status === 'running' ? (
            <>
              <Spinner />
              Optimizing…
            </>
          ) : (
            <>
              <Bolt />
              Start Optimization
            </>
          )}
        </button>
        {optimizationRun.status === 'complete' && !optimizationRun.activeStep ? (
          <span className="text-xs font-medium text-emerald-700">Run finished — review your CV on the left.</span>
        ) : null}
      </div>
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

function Bolt() {
  return (
    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden>
      <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
    </svg>
  );
}
