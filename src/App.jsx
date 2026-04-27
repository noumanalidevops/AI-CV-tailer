import { useCallback, useMemo, useState } from 'react';
import { Navbar } from './components/Navbar.jsx';
import { CVViewer } from './components/CVViewer.jsx';
import { JobDescriptionPanel } from './components/JobDescriptionPanel.jsx';
import { OptimizationPlaybackLayer } from './components/OptimizationPlaybackLayer.jsx';
import { getBlob } from './api.js';
import { emptyCv, useDashboard } from './context/DashboardContext.jsx';
import { extractTextFromFile } from './utils/fileExtract.js';
import { parseCvText } from './utils/parseCvText.js';

function AppShell() {
  const {
    cvData,
    setCvData,
    ingestParsedCv,
    resetCv,
    uid,
    optimizationRun,
    jdAnalyzed,
    previewAcknowledged,
    setPreviewAcknowledged,
    persistBaseCv,
    storedCvId,
    lastOptimizedCvId,
    API_BASE,
  } = useDashboard();

  const [manualEdit, setManualEdit] = useState(false);
  const [parseError, setParseError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [fileLabel, setFileLabel] = useState('');
  const [manualJson, setManualJson] = useState('{\n  "name": "",\n  "experience": [],\n  "skills": []\n}');
  const [downloadBusy, setDownloadBusy] = useState(false);

  const activeStep = useMemo(() => {
    if (!cvData) return 1;
    if (!jdAnalyzed) return 2;
    if (optimizationRun.status !== 'complete') return 3;
    if (!previewAcknowledged) return 4;
    return 5;
  }, [cvData, jdAnalyzed, optimizationRun.status, previewAcknowledged]);

  const onFile = useCallback(
    async (fileList) => {
      const file = fileList?.[0];
      if (!file) return;
      setParseError(null);
      setBusy(true);
      setFileLabel(file.name);
      setPreviewAcknowledged(false);
      try {
        const text = await extractTextFromFile(file);
        const parsed = parseCvText(text);
        const full = { ...parsed, rawText: text };
        ingestParsedCv(full);
        await persistBaseCv(full);
      } catch (e) {
        setParseError(e?.message || 'Could not read that file.');
        resetCv();
      } finally {
        setBusy(false);
      }
    },
    [ingestParsedCv, persistBaseCv, resetCv]
  );

  const downloadOptimizedPdf = useCallback(async () => {
    if (!cvData) return;
    setDownloadBusy(true);
    try {
      let blob;
      if (storedCvId && lastOptimizedCvId) {
        blob = await getBlob(`/cvs/${storedCvId}/optimized/${lastOptimizedCvId}/pdf`);
      } else {
        const r = await fetch(`${API_BASE}/render-cv-pdf`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ cv: cvData }),
        });
        if (!r.ok) throw new Error(await r.text());
        blob = await r.blob();
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'optimized-cv.pdf';
      a.click();
      URL.revokeObjectURL(a.href);
    } catch (e) {
      console.error(e);
      setParseError(e?.message || 'Could not generate PDF. Is the API running?');
    } finally {
      setDownloadBusy(false);
    }
  }, [cvData, storedCvId, lastOptimizedCvId, API_BASE]);

  const updateExperience = (id, field, value) => {
    setCvData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        experience: prev.experience.map((row) =>
          row.id === id
            ? field === 'company' && row.companyLocked
              ? row
              : { ...row, [field]: value }
            : row
        ),
      };
    });
  };

  const addExperience = () => {
    setCvData((prev) => {
      const base = prev || emptyCv();
      return {
        ...base,
        experience: [
          ...base.experience,
          {
            id: uid(),
            company: '',
            companyLocked: false,
            role: '',
            description: '',
          },
        ],
      };
    });
    setManualEdit(true);
  };

  const removeExperience = (id) => {
    setCvData((prev) => {
      if (!prev) return prev;
      return { ...prev, experience: prev.experience.filter((r) => r.id !== id) };
    });
  };

  const applyManualJson = (jsonStr) => {
    setParseError(null);
    try {
      const obj = JSON.parse(jsonStr);
      const exp = (obj.experience || []).map((e) => ({
        id: e.id || uid(),
        company: String(e.company ?? ''),
        companyLocked: Boolean(e.companyLocked),
        role: String(e.role ?? ''),
        description: String(e.description ?? ''),
      }));
      setCvData({
        name: String(obj.name ?? ''),
        experience: exp.length
          ? exp
          : [
              {
                id: uid(),
                company: '',
                companyLocked: false,
                role: '',
                description: '',
              },
            ],
        skills: Array.isArray(obj.skills) ? obj.skills.map(String) : [],
        rawText: obj.rawText || '',
      });
      setManualEdit(false);
    } catch {
      setParseError('Invalid JSON. Check brackets and quotes.');
    }
  };

  return (
    <div className="flex min-h-full flex-col">
      <Navbar activeStep={activeStep} />
      <OptimizationPlaybackLayer />

      <main className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col gap-0 lg:flex-row">
        <section className="flex min-h-0 flex-1 flex-col border-canvas-200/60 p-4 sm:p-6 lg:max-w-[52%] lg:border-r">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h1 className="font-display text-sm font-semibold text-canvas-800">CV viewer</h1>
            {cvData ? (
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                In editor
              </span>
            ) : null}
          </div>
          <div className="min-h-0 flex-1">
            <CVViewer />
          </div>
        </section>

        <section className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-4 sm:p-6">
          <JobDescriptionPanel />

          <div className="rounded-2xl border border-canvas-200 bg-white p-4 shadow-soft sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-canvas-400">CV upload</p>
                <p className="text-sm text-canvas-600">PDF or DOCX — parsed locally in your browser</p>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-accent-hover">
                <input
                  type="file"
                  accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  className="hidden"
                  disabled={busy}
                  onChange={(e) => onFile(e.target.files)}
                />
                {busy ? 'Reading…' : 'Choose file'}
              </label>
            </div>
            {fileLabel ? (
              <p className="mt-2 text-xs text-canvas-500">
                Last file: <span className="font-medium text-canvas-700">{fileLabel}</span>
                {storedCvId ? (
                  <span className="ml-2 rounded bg-canvas-100 px-1.5 py-0.5 text-[10px] text-canvas-600">
                    Saved to server
                  </span>
                ) : null}
              </p>
            ) : null}
            {parseError ? (
              <p className="mt-2 text-sm text-red-600" role="alert">
                {parseError}
              </p>
            ) : null}
          </div>

          <div className="rounded-2xl border border-canvas-200 bg-white p-4 shadow-soft sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-canvas-400">
                Manual structure {manualEdit ? '(on)' : ''}
              </p>
              <button
                type="button"
                className="text-xs font-semibold text-accent hover:underline"
                onClick={() => {
                  if (manualEdit) {
                    setManualEdit(false);
                    return;
                  }
                  const base = cvData ?? { ...emptyCv(), experience: [] };
                  if (!cvData) setCvData(base);
                  setManualJson(
                    JSON.stringify(
                      { name: base.name, experience: base.experience, skills: base.skills },
                      null,
                      2
                    )
                  );
                  setManualEdit(true);
                }}
              >
                {manualEdit ? 'Hide editor' : 'Edit fields / JSON fallback'}
              </button>
            </div>

            {manualEdit ? (
              <div className="mt-4 space-y-4">
                <p className="text-xs text-canvas-500">
                  The CV viewer (left) is the primary editor. Use this panel for JSON or rows where company must be
                  unlocked.
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="text-xs font-medium text-canvas-500">Full name</label>
                    <input
                      className="mt-1 w-full rounded-lg border border-canvas-200 px-3 py-2 text-sm outline-none ring-accent/20 focus:border-accent focus:ring-2"
                      value={cvData?.name ?? ''}
                      onChange={(e) => setCvData((p) => ({ ...(p || emptyCv()), name: e.target.value }))}
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-canvas-600">Experience rows</span>
                    <button
                      type="button"
                      className="rounded-lg border border-canvas-200 bg-canvas-50 px-2 py-1 text-xs font-semibold text-canvas-700 hover:bg-canvas-100"
                      onClick={addExperience}
                    >
                      + Add row
                    </button>
                  </div>
                  {(cvData?.experience || []).map((row) => (
                    <div key={row.id} className="rounded-xl border border-canvas-100 bg-canvas-50/40 p-3">
                      <div className="grid gap-2 sm:grid-cols-2">
                        <div>
                          <label className="text-[11px] font-medium text-canvas-500">Company</label>
                          <input
                            className="mt-0.5 w-full rounded-lg border border-canvas-200 px-2 py-1.5 text-sm disabled:cursor-not-allowed disabled:bg-canvas-100 disabled:text-canvas-500"
                            value={row.company}
                            disabled={row.companyLocked}
                            title={row.companyLocked ? 'Locked from uploaded CV' : ''}
                            onChange={(e) => updateExperience(row.id, 'company', e.target.value)}
                          />
                          {row.companyLocked ? (
                            <p className="mt-0.5 text-[10px] text-canvas-400">Locked from file parse</p>
                          ) : null}
                        </div>
                        <div>
                          <label className="text-[11px] font-medium text-canvas-500">Role</label>
                          <input
                            className="mt-0.5 w-full rounded-lg border border-canvas-200 px-2 py-1.5 text-sm"
                            value={row.role}
                            onChange={(e) => updateExperience(row.id, 'role', e.target.value)}
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="text-[11px] font-medium text-canvas-500">Description</label>
                          <textarea
                            className="mt-0.5 min-h-[72px] w-full rounded-lg border border-canvas-200 px-2 py-1.5 text-sm"
                            value={row.description}
                            onChange={(e) => updateExperience(row.id, 'description', e.target.value)}
                          />
                        </div>
                      </div>
                      <div className="mt-2 flex justify-end">
                        <button
                          type="button"
                          className="text-xs font-medium text-red-600 hover:underline"
                          onClick={() => removeExperience(row.id)}
                        >
                          Remove row
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div>
                  <label className="text-xs font-medium text-canvas-500">Skills (comma-separated)</label>
                  <input
                    className="mt-1 w-full rounded-lg border border-canvas-200 px-3 py-2 text-sm"
                    value={(cvData?.skills || []).join(', ')}
                    onChange={(e) =>
                      setCvData((p) => ({
                        ...(p || emptyCv()),
                        skills: e.target.value
                          .split(',')
                          .map((s) => s.trim())
                          .filter(Boolean),
                      }))
                    }
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-canvas-500">JSON (advanced)</label>
                  <textarea
                    className="mt-1 min-h-[120px] w-full rounded-lg border border-canvas-200 bg-canvas-900/5 p-2 font-mono text-xs"
                    spellCheck={false}
                    id="manual-json"
                    value={manualJson}
                    onChange={(e) => setManualJson(e.target.value)}
                  />
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="rounded-lg bg-canvas-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-canvas-900"
                      onClick={() => applyManualJson(manualJson)}
                    >
                      Apply JSON
                    </button>
                    <button
                      type="button"
                      className="rounded-lg border border-canvas-200 bg-white px-3 py-1.5 text-xs font-semibold text-canvas-700 hover:bg-canvas-50"
                      onClick={() => {
                        if (!cvData) return;
                        setManualJson(
                          JSON.stringify(
                            {
                              name: cvData.name,
                              experience: cvData.experience,
                              skills: cvData.skills,
                            },
                            null,
                            2
                          )
                        );
                      }}
                    >
                      Refresh from fields
                    </button>
                  </div>
                </div>
              </div>
            ) : null}
          </div>

          {optimizationRun.status === 'complete' && activeStep >= 4 ? (
            <div className="rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50/90 to-white p-4 shadow-soft sm:p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">Preview &amp; download</p>
              <p className="mt-1 text-sm text-canvas-600">
                {activeStep === 4
                  ? 'Review the tailored CV on the left. When you are ready, continue to download a PDF.'
                  : 'Your optimized CV is ready. Download a clean PDF for applications.'}
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                {activeStep === 4 ? (
                  <button
                    type="button"
                    className="rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800"
                    onClick={() => setPreviewAcknowledged(true)}
                  >
                    Continue to download
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!cvData || downloadBusy}
                    className="rounded-xl bg-canvas-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-canvas-800 disabled:cursor-not-allowed disabled:opacity-40"
                    onClick={() => downloadOptimizedPdf()}
                  >
                    {downloadBusy ? 'Preparing PDF…' : 'Download Optimized CV'}
                  </button>
                )}
              </div>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={!cvData || activeStep < 5}
              className="rounded-xl border border-canvas-300 bg-white px-4 py-2.5 text-sm font-semibold text-canvas-800 shadow-sm hover:bg-canvas-50 disabled:cursor-not-allowed disabled:opacity-40"
              onClick={() => {
                const blob = new Blob([JSON.stringify(cvData, null, 2)], { type: 'application/json' });
                const a = document.createElement('a');
                a.href = URL.createObjectURL(blob);
                a.download = 'tailored-cv-data.json';
                a.click();
                URL.revokeObjectURL(a.href);
              }}
            >
              Download JSON
            </button>
            {cvData && activeStep >= 2 ? (
              <button
                type="button"
                className="text-sm font-medium text-canvas-500 hover:text-canvas-800"
                onClick={() => {
                  resetCv();
                  setFileLabel('');
                  setManualEdit(false);
                  setParseError(null);
                }}
              >
                Reset CV
              </button>
            ) : null}
          </div>
        </section>
      </main>
    </div>
  );
}

export default function App() {
  return <AppShell />;
}
