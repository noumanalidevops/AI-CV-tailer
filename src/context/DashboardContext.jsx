import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { API_BASE, postJson } from '../api.js';
import { analyzeJobDescription } from '../utils/analyzeJobDescription.js';
import { applyOptimizationStep, computeOptimizedCv, diffOptimizationSteps } from '../utils/optimizeCv.js';

/** @typedef {{ id: string, company: string, companyLocked: boolean, role: string, description: string }} ExperienceRow */
/** @typedef {{ name: string, experience: ExperienceRow[], skills: string[], rawText?: string }} CvData */
/** @typedef {{ keywords: string[], detectedRole: string }} JdAnalysis */

const DashboardContext = createContext(null);

function uid() {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `id-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export const emptyCv = () => ({
  name: '',
  experience: [],
  skills: [],
  rawText: '',
});

const defaultOptimizationOpts = {
  addKeywords: true,
  improveDescriptions: true,
  updateSkills: true,
  atsMode: false,
};

/** @typedef {{ status: string, stepIndex: number, totalSteps: number, activeStep: null | Record<string, unknown>, message: string }} OptimizationRun */

export function DashboardProvider({ children }) {
  const [cvData, setCvData] = useState(/** @type {CvData | null} */ (null));
  const [baseCv, setBaseCv] = useState(/** @type {CvData | null} */ (null));
  const [baseUpdatedAt, setBaseUpdatedAt] = useState(/** @type {number | null} */ (null));

  const [storedCvId, setStoredCvId] = useState(/** @type {string | null} */ (null));
  const [lastOptimizedCvId, setLastOptimizedCvId] = useState(/** @type {string | null} */ (null));

  const [jobDescription, setJobDescription] = useState('');
  const [jdAnalysis, setJdAnalysis] = useState(/** @type {JdAnalysis | null} */ (null));
  const [jdAnalyzing, setJdAnalyzing] = useState(false);
  const [jdAnalyzed, setJdAnalyzed] = useState(false);

  const [previewAcknowledged, setPreviewAcknowledged] = useState(false);

  const [optimizationOpts, setOptimizationOpts] = useState({ ...defaultOptimizationOpts });
  const [optimizationRun, setOptimizationRun] = useState(
    /** @type {OptimizationRun} */ ({
      status: 'idle',
      stepIndex: 0,
      totalSteps: 0,
      activeStep: null,
      message: '',
    })
  );

  const runGuard = useRef(0);

  const persistBaseCv = useCallback(async (/** @type {CvData} */ data) => {
    try {
      const row = await postJson('/cvs', { data });
      setStoredCvId(row.id);
    } catch (e) {
      console.warn('Could not save base CV to server', e);
      setStoredCvId(null);
    }
  }, []);

  const runJdAnalyze = useCallback(async () => {
    setJdAnalyzing(true);
    setJdAnalysis(null);
    setJdAnalyzed(false);
    try {
      const out = await postJson('/analyze-jd', { text: jobDescription });
      setJdAnalysis({
        keywords: out.keywords || [],
        detectedRole: out.detectedRole || '',
      });
      setJdAnalyzed(true);
    } catch (e) {
      console.warn('JD analyze API failed, using local heuristic', e);
      await new Promise((r) => setTimeout(r, 200));
      setJdAnalysis(analyzeJobDescription(jobDescription));
      setJdAnalyzed(true);
    } finally {
      setJdAnalyzing(false);
    }
  }, [jobDescription]);

  const updateBaseCv = useCallback(() => {
    if (!cvData) return;
    const snapshot = structuredClone(cvData);
    setBaseCv(snapshot);
    setBaseUpdatedAt(Date.now());
  }, [cvData]);

  const ingestParsedCv = useCallback((parsed) => {
    setCvData(parsed);
    setBaseCv(structuredClone(parsed));
    setBaseUpdatedAt(Date.now());
    setStoredCvId(null);
    setLastOptimizedCvId(null);
    setJdAnalysis(null);
    setJdAnalyzed(false);
    setPreviewAcknowledged(false);
  }, []);

  const resetCv = useCallback(() => {
    runGuard.current += 1;
    setCvData(null);
    setBaseCv(null);
    setBaseUpdatedAt(null);
    setStoredCvId(null);
    setLastOptimizedCvId(null);
    setJdAnalysis(null);
    setJdAnalyzed(false);
    setPreviewAcknowledged(false);
    setOptimizationRun({
      status: 'idle',
      stepIndex: 0,
      totalSteps: 0,
      activeStep: null,
      message: '',
    });
    setOptimizationOpts({ ...defaultOptimizationOpts });
  }, []);

  const startOptimization = useCallback(async () => {
    const myRid = ++runGuard.current;

    if (!cvData) {
      setOptimizationRun({
        status: 'error',
        stepIndex: 0,
        totalSteps: 0,
        activeStep: null,
        message: 'Upload a CV first.',
      });
      window.setTimeout(() => {
        if (runGuard.current === myRid) {
          setOptimizationRun((r) => ({ ...r, status: 'idle', message: '' }));
        }
      }, 2800);
      return;
    }

    const anyOpt =
      optimizationOpts.addKeywords ||
      optimizationOpts.improveDescriptions ||
      optimizationOpts.updateSkills ||
      optimizationOpts.atsMode;

    if (!anyOpt) {
      setOptimizationRun({
        status: 'error',
        stepIndex: 0,
        totalSteps: 0,
        activeStep: null,
        message: 'Select at least one optimization option.',
      });
      window.setTimeout(() => {
        if (runGuard.current === myRid) {
          setOptimizationRun((r) => ({ ...r, status: 'idle', message: '' }));
        }
      }, 2800);
      return;
    }

    if (!jdAnalyzed && jobDescription.trim()) {
      setJdAnalysis(analyzeJobDescription(jobDescription));
      setJdAnalyzed(true);
    }

    const snapshot = structuredClone(cvData);
    let jd = jdAnalysis;
    if ((!jd || !jd.keywords?.length) && jobDescription.trim()) {
      jd = analyzeJobDescription(jobDescription);
    }
    if (!jd) jd = { keywords: [], detectedRole: '' };

    setPreviewAcknowledged(false);
    setOptimizationRun({
      status: 'loading',
      stepIndex: 0,
      totalSteps: 0,
      activeStep: null,
      message: '',
    });

    /** @type {{ cv: CvData, changes: Array<Record<string, unknown>>, optimizedCvId?: string } | null} */
    let apiPayload = null;
    try {
      apiPayload = await postJson('/optimize-cv', {
        cv: snapshot,
        job: { text: jobDescription },
        options: {
          add_keywords: optimizationOpts.addKeywords,
          improve_descriptions: optimizationOpts.improveDescriptions,
          update_skills: optimizationOpts.updateSkills,
          ats_mode: optimizationOpts.atsMode,
        },
        persist: Boolean(storedCvId),
        base_cv_id: storedCvId || null,
      });
    } catch (e) {
      console.warn('Optimize API failed, using local rules', e);
    }

    if (myRid !== runGuard.current) return;

    if (apiPayload?.cv && Array.isArray(apiPayload.changes)) {
      if (apiPayload.optimizedCvId) {
        setLastOptimizedCvId(apiPayload.optimizedCvId);
      }
      const target = /** @type {CvData} */ (apiPayload.cv);
      const steps = apiPayload.changes;

      if (steps.length === 0) {
        setCvData(structuredClone(target));
        setOptimizationRun({
          status: 'complete',
          stepIndex: 0,
          totalSteps: 0,
          activeStep: null,
          message:
            JSON.stringify(snapshot) === JSON.stringify(target)
              ? 'No changes suggested — try a longer JD or more options.'
              : '',
        });
        return;
      }

      let working = structuredClone(snapshot);

      for (let i = 0; i < steps.length; i++) {
        if (myRid !== runGuard.current) return;
        const st = steps[i];
        const key = `${st.id}-${i}`;

        setOptimizationRun({
          status: 'running',
          stepIndex: i,
          totalSteps: steps.length,
          activeStep: { ...st, phase: 'old', key },
          message: '',
        });
        await new Promise((r) => setTimeout(r, 720));
        if (myRid !== runGuard.current) return;

        setOptimizationRun({
          status: 'running',
          stepIndex: i,
          totalSteps: steps.length,
          activeStep: { ...st, phase: 'reveal', key },
          message: '',
        });
        await new Promise((r) => setTimeout(r, 980));
        if (myRid !== runGuard.current) return;

        working = applyOptimizationStep(working, st);
        setCvData(structuredClone(working));

        setOptimizationRun({
          status: 'running',
          stepIndex: i,
          totalSteps: steps.length,
          activeStep: { ...st, phase: 'applied', key },
          message: '',
        });
        await new Promise((r) => setTimeout(r, 420));
      }

      if (myRid !== runGuard.current) return;
      setCvData(structuredClone(target));
      setOptimizationRun({
        status: 'complete',
        stepIndex: steps.length,
        totalSteps: steps.length,
        activeStep: null,
        message: '',
      });
      return;
    }

    await new Promise((r) => setTimeout(r, 400));
    if (myRid !== runGuard.current) return;

    const target = computeOptimizedCv(snapshot, optimizationOpts, jd);
    const steps = diffOptimizationSteps(snapshot, target);

    if (steps.length === 0) {
      setOptimizationRun({
        status: 'complete',
        stepIndex: 0,
        totalSteps: 0,
        activeStep: null,
        message: 'No changes suggested — try job analysis, a longer JD, or more options.',
      });
      return;
    }

    let working = structuredClone(snapshot);

    for (let i = 0; i < steps.length; i++) {
      if (myRid !== runGuard.current) return;
      const st = steps[i];
      const key = `${st.id}-${i}`;

      setOptimizationRun({
        status: 'running',
        stepIndex: i,
        totalSteps: steps.length,
        activeStep: { ...st, phase: 'old', key },
        message: '',
      });
      await new Promise((r) => setTimeout(r, 720));
      if (myRid !== runGuard.current) return;

      setOptimizationRun({
        status: 'running',
        stepIndex: i,
        totalSteps: steps.length,
        activeStep: { ...st, phase: 'reveal', key },
        message: '',
      });
      await new Promise((r) => setTimeout(r, 980));
      if (myRid !== runGuard.current) return;

      working = applyOptimizationStep(working, st);
      setCvData(structuredClone(working));

      setOptimizationRun({
        status: 'running',
        stepIndex: i,
        totalSteps: steps.length,
        activeStep: { ...st, phase: 'applied', key },
        message: '',
      });
      await new Promise((r) => setTimeout(r, 420));
    }

    if (myRid !== runGuard.current) return;
    setCvData(structuredClone(target));

    if (storedCvId) {
      try {
        const saved = await postJson(`/cvs/${storedCvId}/optimized`, { data: target });
        setLastOptimizedCvId(saved.id);
      } catch (e) {
        console.warn('Could not persist optimized CV', e);
      }
    }

    setOptimizationRun({
      status: 'complete',
      stepIndex: steps.length,
      totalSteps: steps.length,
      activeStep: null,
      message: '',
    });
  }, [cvData, optimizationOpts, jdAnalysis, jobDescription, storedCvId, jdAnalyzed]);

  const value = useMemo(
    () => ({
      cvData,
      setCvData,
      baseCv,
      baseUpdatedAt,
      updateBaseCv,
      ingestParsedCv,
      resetCv,
      jobDescription,
      setJobDescription,
      jdAnalysis,
      jdAnalyzing,
      jdAnalyzed,
      runJdAnalyze,
      optimizationOpts,
      setOptimizationOpts,
      optimizationRun,
      startOptimization,
      uid,
      API_BASE,
      storedCvId,
      lastOptimizedCvId,
      persistBaseCv,
      previewAcknowledged,
      setPreviewAcknowledged,
    }),
    [
      cvData,
      baseCv,
      baseUpdatedAt,
      updateBaseCv,
      ingestParsedCv,
      resetCv,
      jobDescription,
      jdAnalysis,
      jdAnalyzing,
      jdAnalyzed,
      runJdAnalyze,
      optimizationOpts,
      optimizationRun,
      startOptimization,
      storedCvId,
      lastOptimizedCvId,
      persistBaseCv,
      previewAcknowledged,
    ]
  );

  return <DashboardContext.Provider value={value}>{children}</DashboardContext.Provider>;
}

export function useDashboard() {
  const ctx = useContext(DashboardContext);
  if (!ctx) throw new Error('useDashboard must be used within DashboardProvider');
  return ctx;
}
