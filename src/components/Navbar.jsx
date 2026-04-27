const STEPS = [
  { id: 1, label: 'Upload' },
  { id: 2, label: 'Analyze' },
  { id: 3, label: 'Optimize' },
  { id: 4, label: 'Preview' },
  { id: 5, label: 'Download' },
];

export function Navbar({ activeStep }) {
  return (
    <header className="sticky top-0 z-30 border-b border-canvas-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1600px] items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent text-sm font-bold text-white shadow-sm">
            AI
          </div>
          <div className="min-w-0">
            <p className="font-display text-base font-semibold tracking-tight text-canvas-900 sm:text-lg">
              Smart AI CV Tailor
            </p>
            <p className="hidden text-xs text-canvas-500 sm:block">
              One workspace — upload, tune, export
            </p>
          </div>
        </div>

        <nav className="flex shrink-0 items-center gap-1 sm:gap-2" aria-label="Workflow steps">
          {STEPS.map((s, i) => {
            const isActive = activeStep === s.id;
            const isDone = activeStep > s.id;
            return (
              <div key={s.id} className="flex items-center">
                {i > 0 && (
                  <span
                    className={`mx-1 hidden h-px w-6 sm:block ${isDone ? 'bg-accent' : 'bg-canvas-200'}`}
                    aria-hidden
                  />
                )}
                <div
                  className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 sm:px-3 ${
                    isActive
                      ? 'bg-accent-muted text-accent ring-1 ring-accent/20'
                      : isDone
                        ? 'text-canvas-600'
                        : 'text-canvas-400'
                  }`}
                >
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                      isActive
                        ? 'bg-accent text-white'
                        : isDone
                          ? 'bg-canvas-200 text-canvas-700'
                          : 'bg-canvas-100 text-canvas-500'
                    }`}
                  >
                    {isDone ? '✓' : s.id}
                  </span>
                  <span className="hidden text-xs font-medium sm:inline">Step {s.id}</span>
                  <span className="max-w-[4.5rem] truncate text-xs font-medium sm:max-w-none">
                    {s.label}
                  </span>
                </div>
              </div>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
