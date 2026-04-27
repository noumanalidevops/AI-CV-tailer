import { useDashboard } from '../context/DashboardContext.jsx';

export function OptimizationPlaybackLayer() {
  const { optimizationRun } = useDashboard();
  const step = optimizationRun.activeStep;
  const show = step && optimizationRun.status === 'running';

  if (!show) return null;

  const phase = step.phase || 'old';
  const isSkills = step.kind === 'skills';

  return (
    <div className="pointer-events-none fixed inset-x-4 bottom-6 z-40 mx-auto max-w-2xl">
      <div
        className={`pointer-events-auto overflow-hidden rounded-2xl border border-canvas-200/90 bg-white/95 p-4 shadow-2xl shadow-canvas-900/20 ring-1 ring-accent/10 backdrop-blur-md transition duration-500 ${
          phase === 'reveal' ? 'ring-2 ring-accent/30' : ''
        }`}
      >
        <div className="flex items-center justify-between gap-2 border-b border-canvas-100 pb-2">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-canvas-400">Live transformation</p>
          <span className="rounded-md bg-canvas-900 px-2 py-0.5 text-[10px] font-bold text-white">
            {step.kind === 'role' ? 'Role' : step.kind === 'description' ? 'Description' : 'Skills'}
          </span>
        </div>
        <p className="mt-2 text-xs font-medium text-canvas-700">{step.label}</p>

        <div className="mt-3 flex flex-col gap-3 sm:grid sm:grid-cols-[1fr_auto_1fr] sm:items-start">
          <div
            className={`rounded-xl border px-3 py-2 transition-all duration-500 ${
              phase === 'old'
                ? 'border-amber-300/80 bg-amber-50/90 ring-2 ring-amber-200'
                : 'border-canvas-100 bg-canvas-50/80 opacity-50 line-through decoration-canvas-400'
            }`}
          >
            <p className="text-[10px] font-bold uppercase tracking-wider text-amber-800/80">Old</p>
            <pre
              className={`mt-1 max-h-32 overflow-y-auto whitespace-pre-wrap font-sans text-xs leading-relaxed text-canvas-800 ${
                isSkills ? 'font-mono' : ''
              }`}
            >
              {step.before}
            </pre>
          </div>

          <div className="flex justify-center py-1 sm:items-center sm:justify-center sm:py-0 sm:pt-6" aria-hidden>
            <span
              className={`text-xl font-bold text-accent transition-transform duration-500 sm:text-lg ${
                phase === 'reveal' ? 'scale-110' : 'scale-100'
              }`}
            >
              →
            </span>
          </div>

          <div
            className={`rounded-xl border px-3 py-2 transition-all duration-500 ${
              phase === 'reveal' || phase === 'applied'
                ? 'opt-new-enter border-emerald-300/80 bg-emerald-50/90 ring-2 ring-emerald-200/80'
                : 'border-dashed border-canvas-200 bg-canvas-50/50 opacity-40'
            }`}
          >
            <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-800/80">New</p>
            <pre
              className={`mt-1 max-h-32 overflow-y-auto whitespace-pre-wrap font-sans text-xs leading-relaxed text-canvas-900 ${
                isSkills ? 'font-mono' : ''
              } ${phase === 'reveal' || phase === 'applied' ? 'opt-new-text' : ''}`}
            >
              {phase === 'old' ? '…' : step.after}
            </pre>
          </div>
        </div>

        <p className="mt-2 text-center text-[10px] text-canvas-400">
          {phase === 'old' && 'Highlighting original…'}
          {phase === 'reveal' && 'Previewing optimized copy…'}
          {phase === 'applied' && 'Applied to your CV'}
        </p>
      </div>
    </div>
  );
}
