import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Copy } from 'lucide-react';
import { motion } from 'motion/react';
import { STEP_ONE_QUESTIONS, type Language } from '../data/stepOneContent';
import {
  STEP_THREE_COPY,
  type ArenaDiagnosisResult,
  type ArenaObservationsInput,
  type ModeDProbePlan,
  type SilentObservationGuide,
  type StepThreeFinalResult,
  type UserArenaChecks,
  type UserCheckValue,
} from '../data/stepThreeContent';

interface ChanniGate {
  id: string;
  name: string;
  hardLimit: string;
  allowedScope: string;
}

interface ChanniProfile {
  summary: string;
  gates: ChanniGate[];
  hardConstraints: string[];
  softConstraintsFlagged: string[];
  verificationNote: string;
  activeReachPipes: string[];
}

interface SurvivingPond {
  id: string;
  sectorIndex: number;
  sectorTitle: string;
  arena: string;
  reachPipe: string;
  walletHolder: string;
  terrainGroup: string;
}

interface SectorFilterResult {
  sectorIndex: number;
  sectorTitle: string;
  status: 'passed' | 'eliminated';
  survivingPonds: SurvivingPond[];
}

interface ExitGateResult {
  removedPondIds?: string[];
  terrainNormalization?: Record<string, string>;
}

interface PersistedStepTwoRaw {
  signature?: string;
  channi?: ChanniProfile | null;
  sectorResults?: SectorFilterResult[];
  exitGate?: ExitGateResult | null;
}

type StepThreeStage = '3A' | '3B' | '3C' | '3D' | 'final';

interface PersistedStepThree {
  signature: string;
  language: Language;
  stage: StepThreeStage;
  userChecksByPond: Record<string, UserArenaChecks>;
  activePondIds: string[];
  currentPondId: string | null;
  closedPondIds: string[];
  guidesByPond: Record<string, SilentObservationGuide>;
  observationsByPond: Record<string, ArenaObservationsInput>;
  diagnosesByPond: Record<string, ArenaDiagnosisResult>;
  probePlansByPond: Record<string, ModeDProbePlan>;
  probeNotesByPond: Record<string, string>;
  finalByPond: Record<string, StepThreeFinalResult>;
}

interface StepThreeViewProps {
  language: Language;
  answers: Record<string, string>;
  onBackToStep2: () => void;
}

const STEP_TWO_STORAGE_KEY = 'mmb_step_two_state_v1';
const STEP_THREE_STORAGE_KEY = 'mmb_step_three_state_v2';

function computeSignature(
  language: Language,
  answers: Record<string, string>
): string {
  const parts = STEP_ONE_QUESTIONS.map(
    (q) => `${q.id}:${(answers[q.id] ?? '').trim()}`
  );
  return `${language}::${parts.join('|')}`;
}

function readStepTwoData(): {
  signature: string;
  channi: ChanniProfile | null;
  ponds: SurvivingPond[];
} {
  try {
    const raw = window.localStorage.getItem(STEP_TWO_STORAGE_KEY);
    if (!raw) return { signature: '', channi: null, ponds: [] };
    const parsed = JSON.parse(raw) as PersistedStepTwoRaw;
    const removedSet = new Set(parsed.exitGate?.removedPondIds ?? []);
    const normalization = parsed.exitGate?.terrainNormalization ?? {};
    const ponds: SurvivingPond[] = [];
    if (Array.isArray(parsed.sectorResults)) {
      for (const sector of parsed.sectorResults) {
        if (!Array.isArray(sector.survivingPonds)) continue;
        for (const pond of sector.survivingPonds) {
          if (!pond || removedSet.has(pond.id)) continue;
          ponds.push({
            ...pond,
            terrainGroup: normalization[pond.terrainGroup] ?? pond.terrainGroup,
          });
        }
      }
    }
    return {
      signature: typeof parsed.signature === 'string' ? parsed.signature : '',
      channi: parsed.channi ?? null,
      ponds,
    };
  } catch {
    return { signature: '', channi: null, ponds: [] };
  }
}

function readPersistedStepThree(expectedKey: string): PersistedStepThree | null {
  try {
    const raw = window.localStorage.getItem(STEP_THREE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedStepThree>;
    if (parsed.signature !== expectedKey) return null;
    return {
      signature: expectedKey,
      language: parsed.language ?? 'en',
      stage:
        parsed.stage === '3A' ||
        parsed.stage === '3B' ||
        parsed.stage === '3C' ||
        parsed.stage === '3D' ||
        parsed.stage === 'final'
          ? parsed.stage
          : '3A',
      userChecksByPond: parsed.userChecksByPond ?? {},
      activePondIds: Array.isArray(parsed.activePondIds) ? parsed.activePondIds : [],
      currentPondId: typeof parsed.currentPondId === 'string' ? parsed.currentPondId : null,
      closedPondIds: Array.isArray(parsed.closedPondIds) ? parsed.closedPondIds : [],
      guidesByPond: parsed.guidesByPond ?? {},
      observationsByPond: parsed.observationsByPond ?? {},
      diagnosesByPond: parsed.diagnosesByPond ?? {},
      probePlansByPond: parsed.probePlansByPond ?? {},
      probeNotesByPond: parsed.probeNotesByPond ?? {},
      finalByPond: parsed.finalByPond ?? {},
    };
  } catch {
    return null;
  }
}

function writePersistedStepThree(data: PersistedStepThree) {
  try {
    window.localStorage.setItem(STEP_THREE_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

function waitMs(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = window.setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      window.clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

async function postJsonWithRetry<T>(
  url: string,
  payload: unknown,
  signal: AbortSignal
): Promise<T> {
  const maxAttempts = 3;
  let lastError: Error = new Error(
    'Temporary connection hiccup with the server. Click Try again to continue.'
  );

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal,
      });

      const rawText = await response.text();
      const trimmed = rawText.trim();
      const contentType = response.headers.get('content-type') ?? '';
      const looksLikeHtml =
        trimmed.startsWith('<!') ||
        trimmed.startsWith('<html') ||
        contentType.includes('text/html');

      if (looksLikeHtml) {
        lastError = new Error(
          'The server briefly restarted or timed out. Click Try again to continue.'
        );
        if (attempt < maxAttempts - 1) {
          await waitMs(1000 * (attempt + 1), signal);
          continue;
        }
        throw lastError;
      }

      let parsed: (T & { error?: string }) | null = null;
      try {
        parsed = JSON.parse(rawText) as T & { error?: string };
      } catch {
        lastError = new Error(
          'Received an incomplete response from the server. Click Try again.'
        );
        if (attempt < maxAttempts - 1) {
          await waitMs(1000 * (attempt + 1), signal);
          continue;
        }
        throw lastError;
      }

      if (!response.ok) {
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        lastError = new Error(parsed?.error || `Server error (${response.status}).`);
        if (retryable && attempt < maxAttempts - 1) {
          await waitMs(1000 * (attempt + 1), signal);
          continue;
        }
        throw lastError;
      }

      return parsed as T;
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') throw err;
      lastError =
        err instanceof Error
          ? err
          : new Error('Temporary network error. Click Try again to continue.');
      if (attempt < maxAttempts - 1) {
        await waitMs(1000 * (attempt + 1), signal);
        continue;
      }
      throw lastError;
    }
  }

  throw lastError;
}

function scoreUserChecks(checks?: UserArenaChecks): number {
  if (!checks) return 0;
  const weight = (val?: UserCheckValue) =>
    val === 'yes' ? 2 : val === 'unsure' ? 0 : val === 'no' ? -2 : 0;
  return (
    weight(checks.canWatchQuietly) +
    weight(checks.samePersonPays) +
    weight(checks.lessCrowded)
  );
}

export function StepThreeView({
  language,
  answers,
  onBackToStep2,
}: StepThreeViewProps) {
  const copy = STEP_THREE_COPY[language];
  const stepTwoData = useMemo(() => readStepTwoData(), []);
  const ponds = stepTwoData.ponds;
  const channi = stepTwoData.channi;

  const cacheKey = useMemo(() => {
    const baseSig = stepTwoData.signature || computeSignature(language, answers);
    const pondHash = ponds.map((p) => p.id).join(',');
    return `${baseSig}::${language}::${ponds.length}::${pondHash.slice(0, 120)}`;
  }, [stepTwoData.signature, language, answers, ponds]);

  const [initialCache] = useState<PersistedStepThree | null>(() =>
    readPersistedStepThree(cacheKey)
  );

  const [stage, setStage] = useState<StepThreeStage>(initialCache?.stage ?? '3A');
  const [userChecksByPond, setUserChecksByPond] = useState<
    Record<string, UserArenaChecks>
  >(initialCache?.userChecksByPond ?? {});
  const [activePondIds, setActivePondIds] = useState<string[]>(
    initialCache?.activePondIds ?? []
  );
  const [currentPondId, setCurrentPondId] = useState<string | null>(
    initialCache?.currentPondId ?? null
  );
  const [closedPondIds, setClosedPondIds] = useState<string[]>(
    initialCache?.closedPondIds ?? []
  );
  const [guidesByPond, setGuidesByPond] = useState<
    Record<string, SilentObservationGuide>
  >(initialCache?.guidesByPond ?? {});
  const [observationsByPond, setObservationsByPond] = useState<
    Record<string, ArenaObservationsInput>
  >(initialCache?.observationsByPond ?? {});
  const [diagnosesByPond, setDiagnosesByPond] = useState<
    Record<string, ArenaDiagnosisResult>
  >(initialCache?.diagnosesByPond ?? {});
  const [probePlansByPond, setProbePlansByPond] = useState<
    Record<string, ModeDProbePlan>
  >(initialCache?.probePlansByPond ?? {});
  const [probeNotesByPond, setProbeNotesByPond] = useState<Record<string, string>>(
    initialCache?.probeNotesByPond ?? {}
  );
  const [finalByPond, setFinalByPond] = useState<
    Record<string, StepThreeFinalResult>
  >(initialCache?.finalByPond ?? {});

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedGroup, setSelectedGroup] = useState<string>('ALL');
  const [showSkippedList, setShowSkippedList] = useState<boolean>(false);
  const [loadingText, setLoadingText] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedCoordinate, setCopiedCoordinate] = useState<boolean>(false);

  const abortRef = useRef<AbortController | null>(null);

  const pondsById = useMemo(() => {
    const map = new Map<string, SurvivingPond>();
    for (const p of ponds) map.set(p.id, p);
    return map;
  }, [ponds]);

  const currentPond = useMemo(() => {
    if (currentPondId && pondsById.has(currentPondId)) {
      return pondsById.get(currentPondId) ?? null;
    }
    const firstActive = activePondIds.find((id) => pondsById.has(id));
    return firstActive ? (pondsById.get(firstActive) ?? null) : null;
  }, [currentPondId, activePondIds, pondsById]);

  useEffect(() => {
    writePersistedStepThree({
      signature: cacheKey,
      language,
      stage,
      userChecksByPond,
      activePondIds,
      currentPondId,
      closedPondIds,
      guidesByPond,
      observationsByPond,
      diagnosesByPond,
      probePlansByPond,
      probeNotesByPond,
      finalByPond,
    });
  }, [
    cacheKey,
    language,
    stage,
    userChecksByPond,
    activePondIds,
    currentPondId,
    closedPondIds,
    guidesByPond,
    observationsByPond,
    diagnosesByPond,
    probePlansByPond,
    probeNotesByPond,
    finalByPond,
  ]);

  useEffect(() => {
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, []);

  const startFreshController = () => {
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    return controller;
  };

  // Stage 3B: Fetch simple quiet-watching checklist for the chosen place
  const ensureObservationGuide = useCallback(
    async (pond: SurvivingPond) => {
      if (!channi) return;
      if (guidesByPond[pond.id]) return;
      const controller = startFreshController();
      setErrorMessage(null);
      setLoadingText(copy.observeLoading);
      try {
        const data = await postJsonWithRetry<{ guide?: SilentObservationGuide }>(
          '/api/step3/observation-guide',
          { language, channi, pond },
          controller.signal
        );
        if (!data.guide) {
          throw new Error('Could not build your checklist right now.');
        }
        setGuidesByPond((prev) => ({ ...prev, [pond.id]: data.guide! }));
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'Could not build your checklist right now.'
        );
      } finally {
        setLoadingText(null);
      }
    },
    [channi, guidesByPond, language, copy.observeLoading]
  );

  useEffect(() => {
    if (stage === '3B' && currentPond && !guidesByPond[currentPond.id]) {
      void ensureObservationGuide(currentPond);
    }
  }, [stage, currentPond, guidesByPond, ensureObservationGuide]);

  const handleSetUserCheck = (
    pondId: string,
    field: keyof UserArenaChecks,
    value: UserCheckValue
  ) => {
    setUserChecksByPond((prev) => {
      const current = prev[pondId] ?? {};
      const nextVal = current[field] === value ? undefined : value;
      return {
        ...prev,
        [pondId]: {
          ...current,
          [field]: nextVal,
        },
      };
    });
  };

  const handleToggleActiveSelection = (pondId: string) => {
    setActivePondIds((prev) => {
      if (prev.includes(pondId)) {
        return prev.filter((id) => id !== pondId);
      }
      if (prev.length >= 2) {
        return [prev[1], pondId];
      }
      return [...prev, pondId];
    });
  };

  const handleStartObservation = () => {
    if (activePondIds.length === 0) return;
    setCurrentPondId(activePondIds[0]);
    setStage('3B');
    setErrorMessage(null);
    window.scrollTo(0, 0);
  };

  const handleObservationChange = (
    pondId: string,
    field: keyof ArenaObservationsInput,
    value: string
  ) => {
    setObservationsByPond((prev) => {
      const existing = prev[pondId] ?? { modeA: '', modeB: '', modeC: '' };
      return {
        ...prev,
        [pondId]: {
          ...existing,
          [field]: value,
        },
      };
    });
  };

  // Stage 3C: Run honest reality check on what the user actually saw
  const handleRunDiagnosis = async () => {
    if (!channi || !currentPond) return;
    const obs = observationsByPond[currentPond.id] ?? {
      modeA: '',
      modeB: '',
      modeC: '',
    };
    if (!obs.modeA.trim() && !obs.modeB.trim() && !obs.modeC.trim()) {
      return;
    }

    const controller = startFreshController();
    setErrorMessage(null);
    setStage('3C');
    setLoadingText(copy.diagnoseLoading);
    window.scrollTo(0, 0);

    try {
      const data = await postJsonWithRetry<{ diagnosis?: ArenaDiagnosisResult }>(
        '/api/step3/diagnose',
        { language, channi, pond: currentPond, observations: obs },
        controller.signal
      );
      if (!data.diagnosis) {
        throw new Error('Could not complete the reality check.');
      }
      setDiagnosesByPond((prev) => ({
        ...prev,
        [currentPond.id]: data.diagnosis!,
      }));
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not complete the reality check.'
      );
    } finally {
      setLoadingText(null);
    }
  };

  // Stage 3D: Generate simple real-life past-event questions
  const handleProceedToProbe = async () => {
    if (!channi || !currentPond) return;
    const diagnosis = diagnosesByPond[currentPond.id];
    if (!diagnosis) return;

    setStage('3D');
    setErrorMessage(null);
    window.scrollTo(0, 0);

    if (probePlansByPond[currentPond.id]) return;

    const controller = startFreshController();
    setLoadingText(copy.probeLoading);
    try {
      const data = await postJsonWithRetry<{ probePlan?: ModeDProbePlan }>(
        '/api/step3/probe-plan',
        { language, channi, pond: currentPond, diagnosis },
        controller.signal
      );
      if (!data.probePlan) {
        throw new Error('Could not prepare your questions right now.');
      }
      setProbePlansByPond((prev) => ({
        ...prev,
        [currentPond.id]: data.probePlan!,
      }));
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Could not prepare your questions right now.'
      );
    } finally {
      setLoadingText(null);
    }
  };

  // Finalize 7-point plain summary or honest skip
  const handleFinalizeCoordinate = async (includeProbeNotes: boolean) => {
    if (!channi || !currentPond) return;
    const obs = observationsByPond[currentPond.id] ?? {
      modeA: '',
      modeB: '',
      modeC: '',
    };
    const diagnosis = diagnosesByPond[currentPond.id];
    if (!diagnosis) return;

    const controller = startFreshController();
    setStage('final');
    setErrorMessage(null);
    setLoadingText(copy.finalLoading);
    window.scrollTo(0, 0);

    try {
      const data = await postJsonWithRetry<{ result?: StepThreeFinalResult }>(
        '/api/step3/finalize',
        {
          language,
          channi,
          pond: currentPond,
          observations: obs,
          diagnosis,
          probeNotes: includeProbeNotes
            ? probeNotesByPond[currentPond.id] ?? ''
            : '',
        },
        controller.signal
      );
      if (!data.result) {
        throw new Error('Could not save the final summary.');
      }
      setFinalByPond((prev) => ({
        ...prev,
        [currentPond.id]: data.result!,
      }));
      if (data.result.verdict === 'CLOSED_NON_REACTIVE') {
        setClosedPondIds((prev) =>
          prev.includes(currentPond.id) ? prev : [...prev, currentPond.id]
        );
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not save the final summary.'
      );
    } finally {
      setLoadingText(null);
    }
  };

  const handleCloseArenaAndPickNext = (pondId: string) => {
    setClosedPondIds((prev) => (prev.includes(pondId) ? prev : [...prev, pondId]));
    setActivePondIds((prev) => prev.filter((id) => id !== pondId));
    setCurrentPondId(null);
    setStage('3A');
    setErrorMessage(null);
    window.scrollTo(0, 0);
  };

  const handleCopyCoordinate = async () => {
    if (!currentPond) return;
    const finalRes = finalByPond[currentPond.id];
    if (!finalRes?.coordinate) return;
    const c = finalRes.coordinate;
    const text = [
      `${currentPond.arena} (#${currentPond.sectorIndex})`,
      `${copy.triageReachLabel}: ${currentPond.reachPipe}`,
      `${copy.triagePaysLabel}: ${currentPond.walletHolder}`,
      '',
      `${copy.coordinateFields.brokenMechanism}: ${c.brokenMechanism}`,
      `${copy.coordinateFields.costOfInaction}: ${c.costOfInaction}`,
      `${copy.coordinateFields.currentCompensator}: ${c.currentCompensator}`,
      `${copy.coordinateFields.alignedPlayerMap}: ${c.alignedPlayerMap}`,
      `${copy.coordinateFields.observedStateEvidence}: ${c.observedStateEvidence}`,
      `${copy.coordinateFields.dominantBlockerOnA}: ${c.dominantBlockerOnA}`,
      `${copy.coordinateFields.falsificationCondition}: ${c.falsificationCondition}`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(text);
      setCopiedCoordinate(true);
      window.setTimeout(() => setCopiedCoordinate(false), 2000);
    } catch {
      setCopiedCoordinate(false);
    }
  };

  // Empty guard if user visits #/step-3 before Step 2 finishes
  if (!channi || ponds.length === 0) {
    return (
      <main className="min-h-screen w-full bg-[#f5f5f7] text-[#1d1d1f] flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-[520px] bg-[#ffffff] border border-[#e0e0e0] rounded-[18px] p-8 sm:p-10 text-center">
          <p className="text-[13px] text-[#7a7a7a]">{copy.kicker}</p>
          <h1 className="mt-3 text-[26px] font-semibold leading-[1.15] tracking-[-0.015em] text-[#1d1d1f]">
            {copy.emptyStep2Title}
          </h1>
          <p className="mt-3 text-[15px] leading-[1.5] text-[#7a7a7a]">
            {copy.emptyStep2Body}
          </p>
          <button
            type="button"
            onClick={onBackToStep2}
            className="mt-7 inline-flex items-center justify-center rounded-full bg-[#0066cc] text-[#ffffff] px-7 py-2.5 min-h-[44px] text-[15px] cursor-pointer transition-transform duration-150 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0071e3]"
          >
            {copy.emptyStep2Action}
          </button>
        </div>
      </main>
    );
  }

  const closedSet = new Set(closedPondIds);

  const openPonds = useMemo(
    () => ponds.filter((p) => !closedSet.has(p.id)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ponds, closedPondIds]
  );

  const skippedPonds = useMemo(
    () => ponds.filter((p) => closedSet.has(p.id)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ponds, closedPondIds]
  );

  const groupCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of openPonds) {
      counts.set(p.terrainGroup, (counts.get(p.terrainGroup) ?? 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [openPonds]);

  // Neutral ordering: preserves exact Step 2 order unless the USER marks self-checks
  const visibleOpenPonds = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = openPonds.filter((p) => {
      if (selectedGroup !== 'ALL' && p.terrainGroup !== selectedGroup) {
        return false;
      }
      if (!q) return true;
      return (
        p.arena.toLowerCase().includes(q) ||
        p.reachPipe.toLowerCase().includes(q) ||
        p.walletHolder.toLowerCase().includes(q) ||
        p.terrainGroup.toLowerCase().includes(q)
      );
    });

    return filtered
      .map((pond, originalIdx) => ({
        pond,
        originalIdx,
        score: scoreUserChecks(userChecksByPond[pond.id]),
      }))
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return a.originalIdx - b.originalIdx;
      })
      .map((entry) => entry.pond);
  }, [openPonds, selectedGroup, searchQuery, userChecksByPond]);

  const currentGuide = currentPond ? guidesByPond[currentPond.id] ?? null : null;
  const currentObs = currentPond
    ? observationsByPond[currentPond.id] ?? { modeA: '', modeB: '', modeC: '' }
    : { modeA: '', modeB: '', modeC: '' };
  const currentDiagnosis = currentPond
    ? diagnosesByPond[currentPond.id] ?? null
    : null;
  const currentProbePlan = currentPond
    ? probePlansByPond[currentPond.id] ?? null
    : null;
  const currentProbeNotes = currentPond ? probeNotesByPond[currentPond.id] ?? '' : '';
  const currentFinal = currentPond ? finalByPond[currentPond.id] ?? null : null;

  const hasObservationText =
    currentObs.modeA.trim().length > 0 ||
    currentObs.modeB.trim().length > 0 ||
    currentObs.modeC.trim().length > 0;

  const canVisitStage = (target: '3A' | '3B' | '3C' | '3D') => {
    if (target === '3A') return true;
    if (!currentPond) return false;
    if (target === '3B') return true;
    if (target === '3C') return Boolean(currentDiagnosis);
    if (target === '3D') return Boolean(currentProbePlan || currentFinal);
    return false;
  };

  const checkFields: Array<{
    key: keyof UserArenaChecks;
    label: string;
  }> = [
    { key: 'canWatchQuietly', label: copy.triageCheckShort.canWatchQuietly },
    { key: 'samePersonPays', label: copy.triageCheckShort.samePersonPays },
    { key: 'lessCrowded', label: copy.triageCheckShort.lessCrowded },
  ];

  return (
    <main className="min-h-screen w-full bg-[#f5f5f7] text-[#1d1d1f] px-4 py-10 sm:px-8 sm:py-14">
      <div className="mx-auto w-full max-w-[840px]">
        {/* Quiet minimal top bar */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <span className="text-[13px] text-[#7a7a7a] whitespace-nowrap">
            {copy.kicker}
          </span>

          <nav
            aria-label="Step 3 stages"
            className="flex items-center gap-1 bg-[#ebebef] p-1 rounded-[10px]"
          >
            {(['3A', '3B', '3C', '3D'] as const).map((key) => {
              const isActive =
                stage === key || (stage === 'final' && key === '3D');
              const enabled = canVisitStage(key);
              return (
                <button
                  key={key}
                  type="button"
                  disabled={!enabled}
                  onClick={() => {
                    if (!enabled) return;
                    if (key === '3D' && currentFinal) {
                      setStage('final');
                    } else {
                      setStage(key);
                    }
                    setErrorMessage(null);
                  }}
                  className={`px-3 py-1.5 min-h-[34px] text-[12px] rounded-[7px] whitespace-nowrap shrink-0 transition-colors ${
                    isActive
                      ? 'bg-[#ffffff] text-[#1d1d1f] font-semibold'
                      : enabled
                        ? 'text-[#555555] hover:text-[#1d1d1f] cursor-pointer'
                        : 'text-[#a1a1a6] cursor-not-allowed'
                  }`}
                >
                  {copy.stageLabels[key]}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={onBackToStep2}
            className="text-[13px] text-[#0066cc] hover:underline py-1 cursor-pointer whitespace-nowrap shrink-0"
          >
            {copy.backToStep2}
          </button>
        </div>

        {/* Active place switcher when user picked 2 places */}
        {stage !== '3A' && activePondIds.length > 1 && (
          <div className="mt-6 flex flex-wrap items-center gap-2">
            {activePondIds.map((id, idx) => {
              const pond = pondsById.get(id);
              if (!pond) return null;
              const isCurrent = currentPond?.id === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setCurrentPondId(id);
                    setErrorMessage(null);
                    if (finalByPond[id]) {
                      setStage('final');
                    } else if (diagnosesByPond[id]) {
                      setStage('3C');
                    } else {
                      setStage('3B');
                    }
                  }}
                  className={`px-3.5 py-2 min-h-[38px] text-[13px] rounded-[10px] border transition-colors cursor-pointer max-w-full truncate ${
                    isCurrent
                      ? 'bg-[#ffffff] border-[#1d1d1f] text-[#1d1d1f] font-semibold'
                      : 'bg-transparent border-[#dcdce0] text-[#555555] hover:text-[#1d1d1f]'
                  }`}
                >
                  {idx + 1}. {pond.arena}
                </button>
              );
            })}
          </div>
        )}

        {/* Loading state (only for 3B/3C/3D — 3A loads instantly with zero AI guessing) */}
        {loadingText && (
          <section
            aria-live="polite"
            className="mt-6 bg-[#ffffff] border border-[#e0e0e0] rounded-[18px] p-10 text-center"
          >
            <p className="text-[15px] text-[#555555] mmb-shimmer-text">
              {loadingText}
            </p>
          </section>
        )}

        {/* Error state */}
        {!loadingText && errorMessage && (
          <section
            role="alert"
            className="mt-6 bg-[#ffffff] border border-[#e0e0e0] rounded-[18px] p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
          >
            <p className="text-[14px] leading-[1.5] text-[#555555] break-words min-w-0">
              {errorMessage}
            </p>
            <button
              type="button"
              onClick={() => {
                if (stage === '3B' && currentPond)
                  void ensureObservationGuide(currentPond);
                else if (stage === '3C') void handleRunDiagnosis();
                else if (stage === '3D') void handleProceedToProbe();
                else if (stage === 'final')
                  void handleFinalizeCoordinate(Boolean(currentProbeNotes.trim()));
              }}
              className="inline-flex items-center justify-center rounded-full bg-[#0066cc] text-[#ffffff] px-6 py-2 min-h-[42px] text-[14px] whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copy.retryLabel}
            </button>
          </section>
        )}

        {/* STAGE 3A — 100% NEUTRAL, ZERO AI ASSUMPTIONS, USER PICKS 1 OR 2 */}
        {!loadingText && stage === '3A' && (
          <motion.section
            key="stage-3a"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="mt-6 bg-[#ffffff] border border-[#e0e0e0] rounded-[18px] p-6 sm:p-9"
          >
            <h1 className="text-[26px] sm:text-[32px] font-semibold leading-[1.12] tracking-[-0.015em] text-[#1d1d1f] [text-wrap:balance]">
              {copy.triageTitle}
            </h1>
            <p className="mt-2.5 text-[15px] leading-[1.5] text-[#555555] max-w-[660px]">
              {copy.triageSubtitle}
            </p>
            <p className="mt-2 text-[13px] leading-[1.45] text-[#7a7a7a]">
              {copy.triageNoAiNote}
            </p>

            {/* Plain 3-question guide (no AI scoring) */}
            <div className="mt-6 pt-5 border-t border-[#f0f0f0]">
              <h2 className="text-[13px] font-semibold text-[#7a7a7a]">
                {copy.triageGuideHeading}
              </h2>
              <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-4 text-[13px] leading-[1.45]">
                <div>
                  <p className="font-semibold text-[#1d1d1f]">
                    1. {copy.triageCheck1Title}
                  </p>
                  <p className="mt-1 text-[#555555]">{copy.triageCheck1Desc}</p>
                </div>
                <div>
                  <p className="font-semibold text-[#1d1d1f]">
                    2. {copy.triageCheck2Title}
                  </p>
                  <p className="mt-1 text-[#555555]">{copy.triageCheck2Desc}</p>
                </div>
                <div>
                  <p className="font-semibold text-[#1d1d1f]">
                    3. {copy.triageCheck3Title}
                  </p>
                  <p className="mt-1 text-[#555555]">{copy.triageCheck3Desc}</p>
                </div>
              </div>
            </div>

            {/* Clean search + Step 2 group filter */}
            <div className="mt-6 pt-5 border-t border-[#f0f0f0] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-[13px] font-semibold text-[#7a7a7a] tabular-nums">
                  {copy.triageListHeading} ({openPonds.length})
                </h2>
                <span className="text-[13px] text-[#7a7a7a] tabular-nums">
                  {copy.triageSelectedCount(activePondIds.length)}
                </span>
              </div>

              {openPonds.length > 6 && (
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={copy.triageSearchPlaceholder}
                  className="w-full rounded-[10px] border border-[#dcdce0] bg-[#fafafa] px-3.5 py-2.5 text-[14px] text-[#1d1d1f] placeholder:text-[#9a9aa0] focus:bg-[#ffffff] focus:border-[#0066cc] focus:outline-none"
                />
              )}

              {groupCounts.length > 1 && (
                <div
                  role="tablist"
                  aria-label="Groups"
                  className="flex flex-wrap items-center gap-1.5"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={selectedGroup === 'ALL'}
                    onClick={() => setSelectedGroup('ALL')}
                    className={`px-3 py-1.5 min-h-[34px] text-[12px] rounded-[8px] cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                      selectedGroup === 'ALL'
                        ? 'bg-[#1d1d1f] text-[#ffffff]'
                        : 'bg-[#f5f5f7] text-[#333333] hover:text-[#1d1d1f]'
                    }`}
                  >
                    {copy.triageAllGroupsLabel} ({openPonds.length})
                  </button>
                  {groupCounts.map(([group, count]) => (
                    <button
                      key={group}
                      type="button"
                      role="tab"
                      aria-selected={selectedGroup === group}
                      onClick={() => setSelectedGroup(group)}
                      className={`px-3 py-1.5 min-h-[34px] text-[12px] rounded-[8px] cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                        selectedGroup === group
                          ? 'bg-[#1d1d1f] text-[#ffffff]'
                          : 'bg-[#f5f5f7] text-[#333333] hover:text-[#1d1d1f]'
                      }`}
                    >
                      {group} ({count})
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Neutral Step 2 places list — zero AI ranking */}
            <div className="mt-4 divide-y divide-[#f0f0f0] border-t border-[#f0f0f0]">
              {visibleOpenPonds.map((pond) => {
                const isSelected = activePondIds.includes(pond.id);
                const isVerified =
                  finalByPond[pond.id]?.verdict === 'VERIFIED_COORDINATE';
                const checks = userChecksByPond[pond.id] ?? {};

                return (
                  <div
                    key={pond.id}
                    className="py-5 flex flex-col gap-3.5"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-[#7a7a7a] tabular-nums">
                          <span>#{pond.sectorIndex}</span>
                          <span aria-hidden="true">·</span>
                          <span>{pond.terrainGroup}</span>
                          {isVerified && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#15803d] font-medium">
                                {copy.triageConfirmedTag}
                              </span>
                            </>
                          )}
                        </div>

                        <h3 className="mt-1 text-[16px] font-semibold leading-[1.35] text-[#1d1d1f]">
                          {pond.arena}
                        </h3>

                        <div className="mt-2 space-y-1 text-[13px] leading-[1.45] text-[#555555]">
                          {pond.reachPipe && (
                            <p>
                              <span className="text-[#7a7a7a]">
                                {copy.triageReachLabel}:
                              </span>{' '}
                              {pond.reachPipe}
                            </p>
                          )}
                          {pond.walletHolder && (
                            <p>
                              <span className="text-[#7a7a7a]">
                                {copy.triagePaysLabel}:
                              </span>{' '}
                              {pond.walletHolder}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="shrink-0 pt-0.5">
                        <button
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => handleToggleActiveSelection(pond.id)}
                          className={`inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2 min-h-[40px] text-[13px] whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0071e3] ${
                            isSelected
                              ? 'bg-[#1d1d1f] text-[#ffffff]'
                              : 'bg-[#f5f5f7] text-[#1d1d1f] hover:bg-[#e8e8ed]'
                          }`}
                        >
                          {isSelected && (
                            <Check className="h-3.5 w-3.5" strokeWidth={2} />
                          )}
                          <span>
                            {isSelected
                              ? copy.triageSelectedLabel
                              : copy.triageSelectLabel}
                          </span>
                        </button>
                      </div>
                    </div>

                    {/* Optional 1-tap user self-checks (no AI defaults) */}
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-[12px] text-[#7a7a7a]">
                      {checkFields.map((field) => {
                        const val = checks[field.key];
                        return (
                          <div
                            key={field.key}
                            className="flex items-center gap-1.5"
                          >
                            <span>{field.label}</span>
                            <div className="inline-flex items-center gap-0.5 bg-[#f5f5f7] p-0.5 rounded-[7px]">
                              {(['yes', 'unsure', 'no'] as const).map((opt) => {
                                const active = val === opt;
                                return (
                                  <button
                                    key={opt}
                                    type="button"
                                    aria-pressed={active}
                                    onClick={() =>
                                      handleSetUserCheck(pond.id, field.key, opt)
                                    }
                                    className={`px-2 py-0.5 rounded-[5px] text-[11px] cursor-pointer transition-colors whitespace-nowrap ${
                                      active
                                        ? opt === 'yes'
                                          ? 'bg-[#1d1d1f] text-[#ffffff]'
                                          : opt === 'no'
                                            ? 'bg-[#b91c1c] text-[#ffffff]'
                                            : 'bg-[#ffffff] text-[#1d1d1f] font-medium'
                                        : 'text-[#666666] hover:text-[#1d1d1f]'
                                    }`}
                                  >
                                    {copy.triageOptionLabels[opt]}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Collapsible Skipped list */}
            {skippedPonds.length > 0 && (
              <div className="mt-4 pt-5 border-t border-[#f0f0f0]">
                <button
                  type="button"
                  aria-expanded={showSkippedList}
                  onClick={() => setShowSkippedList((prev) => !prev)}
                  className="w-full flex items-center justify-between gap-4 py-1 text-left cursor-pointer"
                >
                  <span className="text-[14px] font-semibold text-[#7a7a7a]">
                    {copy.triageSkippedHeading}{' '}
                    <span className="font-normal tabular-nums">
                      ({skippedPonds.length})
                    </span>
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-[#7a7a7a] transition-transform duration-200 ${
                      showSkippedList ? 'rotate-180' : ''
                    }`}
                    strokeWidth={1.75}
                  />
                </button>

                {showSkippedList && (
                  <div className="mt-2 divide-y divide-[#f0f0f0]">
                    {skippedPonds.map((pond) => (
                      <div
                        key={pond.id}
                        className="py-3 flex items-center justify-between gap-4 text-[14px]"
                      >
                        <span className="text-[#7a7a7a] line-through">
                          {pond.arena}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setClosedPondIds((prev) =>
                              prev.filter((id) => id !== pond.id)
                            )
                          }
                          className="text-[13px] text-[#0066cc] hover:underline cursor-pointer whitespace-nowrap shrink-0"
                        >
                          {copy.triageReopenLabel}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Footer primary CTA */}
            <div className="mt-8 pt-6 border-t border-[#f0f0f0] flex flex-wrap items-center justify-between gap-4">
              <p className="text-[13px] text-[#7a7a7a]">
                {copy.triageSelectionHint}
              </p>
              <button
                type="button"
                disabled={activePondIds.length === 0}
                onClick={handleStartObservation}
                className="inline-flex items-center justify-center rounded-full bg-[#0066cc] disabled:bg-[#d2d2d7] text-[#ffffff] px-7 py-2.5 min-h-[44px] text-[15px] whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed transition-transform duration-150 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0071e3]"
              >
                {copy.triageStartAction}
              </button>
            </div>
          </motion.section>
        )}

        {/* STAGE 3B — WATCH QUIETLY (ZERO MESSAGING) */}
        {!loadingText && stage === '3B' && currentPond && currentGuide && (
          <motion.section
            key={`stage-3b-${currentPond.id}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="mt-6 bg-[#ffffff] border border-[#e0e0e0] rounded-[18px] p-6 sm:p-9"
          >
            <p className="text-[13px] text-[#7a7a7a] tabular-nums">
              #{currentPond.sectorIndex} · {currentPond.arena}
            </p>
            <h1 className="mt-2 text-[26px] sm:text-[32px] font-semibold leading-[1.12] tracking-[-0.015em] text-[#1d1d1f] [text-wrap:balance]">
              {copy.observeTitle}
            </h1>
            <p className="mt-2.5 text-[15px] leading-[1.5] text-[#555555]">
              {currentGuide.observationScope || copy.observeSubtitle}
            </p>

            {/* Where to look quietly */}
            {currentGuide.whereToLookSilently.length > 0 && (
              <div className="mt-6 pt-5 border-t border-[#f0f0f0]">
                <h2 className="text-[13px] font-semibold text-[#1d1d1f]">
                  {copy.observeWhereHeading}
                </h2>
                <ul className="mt-2.5 space-y-1.5 text-[14px] leading-[1.5] text-[#333333]">
                  {currentGuide.whereToLookSilently.map((place, idx) => (
                    <li key={idx}>— {place}</li>
                  ))}
                </ul>
                {currentGuide.zeroMessagingReminder && (
                  <p className="mt-3 text-[13px] text-[#7a7a7a]">
                    {currentGuide.zeroMessagingReminder}
                  </p>
                )}
              </div>
            )}

            {/* 3 Simple Quiet-Watching Inputs */}
            <div className="mt-7 pt-6 border-t border-[#f0f0f0] space-y-7">
              <div>
                <label
                  htmlFor="obs-mode-a"
                  className="block text-[15px] font-semibold text-[#1d1d1f]"
                >
                  {copy.observeModeALabel}
                </label>
                {currentGuide.modeA.whatToWatch.length > 0 && (
                  <ul className="mt-2 space-y-1 text-[13px] leading-[1.45] text-[#7a7a7a]">
                    {currentGuide.modeA.whatToWatch.map((item, idx) => (
                      <li key={idx}>· {item}</li>
                    ))}
                  </ul>
                )}
                <textarea
                  id="obs-mode-a"
                  rows={3}
                  value={currentObs.modeA}
                  onChange={(e) =>
                    handleObservationChange(currentPond.id, 'modeA', e.target.value)
                  }
                  placeholder={copy.observeModeAPlaceholder}
                  className="mt-3 w-full rounded-[12px] border border-[#dcdce0] bg-[#fafafa] px-4 py-3 text-[15px] leading-[1.5] text-[#1d1d1f] placeholder:text-[#9a9aa0] focus:bg-[#ffffff] focus:border-[#0066cc] focus:outline-none resize-y"
                />
              </div>

              <div>
                <label
                  htmlFor="obs-mode-b"
                  className="block text-[15px] font-semibold text-[#1d1d1f]"
                >
                  {copy.observeModeBLabel}
                </label>
                {currentGuide.modeB.whatToWatch.length > 0 && (
                  <ul className="mt-2 space-y-1 text-[13px] leading-[1.45] text-[#7a7a7a]">
                    {currentGuide.modeB.whatToWatch.map((item, idx) => (
                      <li key={idx}>· {item}</li>
                    ))}
                  </ul>
                )}
                <textarea
                  id="obs-mode-b"
                  rows={3}
                  value={currentObs.modeB}
                  onChange={(e) =>
                    handleObservationChange(currentPond.id, 'modeB', e.target.value)
                  }
                  placeholder={copy.observeModeBPlaceholder}
                  className="mt-3 w-full rounded-[12px] border border-[#dcdce0] bg-[#fafafa] px-4 py-3 text-[15px] leading-[1.5] text-[#1d1d1f] placeholder:text-[#9a9aa0] focus:bg-[#ffffff] focus:border-[#0066cc] focus:outline-none resize-y"
                />
              </div>

              <div>
                <label
                  htmlFor="obs-mode-c"
                  className="block text-[15px] font-semibold text-[#1d1d1f]"
                >
                  {copy.observeModeCLabel}
                </label>
                {currentGuide.modeC.whatToWatch.length > 0 && (
                  <ul className="mt-2 space-y-1 text-[13px] leading-[1.45] text-[#7a7a7a]">
                    {currentGuide.modeC.whatToWatch.map((item, idx) => (
                      <li key={idx}>· {item}</li>
                    ))}
                  </ul>
                )}
                <textarea
                  id="obs-mode-c"
                  rows={3}
                  value={currentObs.modeC}
                  onChange={(e) =>
                    handleObservationChange(currentPond.id, 'modeC', e.target.value)
                  }
                  placeholder={copy.observeModeCPlaceholder}
                  className="mt-3 w-full rounded-[12px] border border-[#dcdce0] bg-[#fafafa] px-4 py-3 text-[15px] leading-[1.5] text-[#1d1d1f] placeholder:text-[#9a9aa0] focus:bg-[#ffffff] focus:border-[#0066cc] focus:outline-none resize-y"
                />
              </div>
            </div>

            {currentGuide.falsificationTrigger && (
              <div className="mt-6 pt-5 border-t border-[#f0f0f0]">
                <p className="text-[12px] font-semibold text-[#7a7a7a]">
                  {copy.observeExitTriggerLabel}
                </p>
                <p className="mt-1 text-[14px] leading-[1.5] text-[#555555]">
                  {currentGuide.falsificationTrigger}
                </p>
              </div>
            )}

            <div className="mt-8 pt-6 border-t border-[#f0f0f0] flex flex-wrap items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => {
                  setStage('3A');
                  setErrorMessage(null);
                }}
                className="text-[14px] text-[#7a7a7a] hover:text-[#1d1d1f] py-2 cursor-pointer whitespace-nowrap"
              >
                {copy.observeChangeArenaAction}
              </button>

              <button
                type="button"
                disabled={!hasObservationText}
                onClick={() => void handleRunDiagnosis()}
                className="inline-flex items-center justify-center rounded-full bg-[#0066cc] disabled:bg-[#d2d2d7] text-[#ffffff] px-7 py-2.5 min-h-[44px] text-[15px] whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed transition-transform duration-150 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0071e3]"
              >
                {copy.observeSubmitAction}
              </button>
            </div>
          </motion.section>
        )}

        {/* STAGE 3C — REALITY CHECK (PLAIN LANGUAGE) */}
        {!loadingText && stage === '3C' && currentPond && currentDiagnosis && (
          <motion.section
            key={`stage-3c-${currentPond.id}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="mt-6 bg-[#ffffff] border border-[#e0e0e0] rounded-[18px] p-6 sm:p-9"
          >
            <p className="text-[13px] text-[#7a7a7a] tabular-nums">
              #{currentPond.sectorIndex} · {currentPond.arena}
            </p>
            <h1 className="mt-2 text-[26px] sm:text-[32px] font-semibold leading-[1.12] tracking-[-0.015em] text-[#1d1d1f] [text-wrap:balance]">
              {copy.diagnoseTitle}
            </h1>

            {/* Honest Verdict Banner */}
            <div className="mt-5 rounded-[12px] bg-[#f5f5f7] px-5 py-4">
              <p
                className={`text-[13px] font-semibold ${
                  currentDiagnosis.falsificationStatus === 'CLOSED_NON_REACTIVE'
                    ? 'text-[#b91c1c]'
                    : currentDiagnosis.falsificationStatus === 'VERIFIED_ACTIVE'
                      ? 'text-[#15803d]'
                      : 'text-[#1d1d1f]'
                }`}
              >
                {currentDiagnosis.falsificationStatus === 'CLOSED_NON_REACTIVE'
                  ? copy.diagnoseVerdictClosedLabel
                  : currentDiagnosis.falsificationStatus === 'VERIFIED_ACTIVE'
                    ? copy.diagnoseVerdictVerifiedLabel
                    : copy.diagnoseVerdictNeedsProbeLabel}
              </p>
              <p className="mt-1.5 text-[15px] leading-[1.5] text-[#1d1d1f]">
                {currentDiagnosis.verdictSummary}
              </p>
            </div>

            {/* 1. Where things stand right now (plain label — no S0-S5 jargon) */}
            <div className="mt-7 pt-6 border-t border-[#f0f0f0]">
              <h2 className="text-[13px] font-semibold text-[#7a7a7a]">
                {copy.diagnoseStateHeading}
              </h2>
              <p className="mt-2 text-[17px] font-semibold text-[#1d1d1f]">
                {copy.statePlainLabels[currentDiagnosis.stateCode]}
              </p>
              <p className="mt-1.5 text-[14px] leading-[1.55] text-[#333333]">
                {currentDiagnosis.stateExplanation}
              </p>
            </div>

            {/* 2. How they handle it today */}
            <div className="mt-7 pt-6 border-t border-[#f0f0f0]">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-[13px] font-semibold text-[#7a7a7a]">
                  {copy.diagnoseCompetitorsHeading}
                </h2>
                <span className="text-[13px] text-[#555555]">
                  {copy.diagnoseCompensatorHeading}:{' '}
                  <strong className="font-semibold text-[#1d1d1f]">
                    {copy.elasticityLabels[currentDiagnosis.compensatorElasticity]}
                  </strong>
                </span>
              </div>

              {currentDiagnosis.compensatorNote && (
                <p className="mt-2 text-[14px] leading-[1.5] text-[#333333]">
                  {currentDiagnosis.compensatorNote}
                </p>
              )}

              {currentDiagnosis.existingCompetitors.length > 0 && (
                <div className="mt-4 divide-y divide-[#f0f0f0] border-t border-[#f0f0f0]">
                  {currentDiagnosis.existingCompetitors.map((comp) => (
                    <div
                      key={comp.competitor}
                      className="py-3 grid grid-cols-1 sm:grid-cols-12 gap-2 text-[14px]"
                    >
                      <div className="sm:col-span-4 font-medium text-[#1d1d1f]">
                        {comp.label}
                      </div>
                      <div className="sm:col-span-2 text-[13px] text-[#7a7a7a]">
                        {comp.present
                          ? copy.diagnosePresentYes
                          : copy.diagnosePresentNo}
                      </div>
                      <div className="sm:col-span-6 text-[#555555]">
                        {comp.note}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 3. What could stop or backfire */}
            <div className="mt-7 pt-6 border-t border-[#f0f0f0]">
              <h2 className="text-[13px] font-semibold text-[#7a7a7a]">
                {copy.diagnoseControlHeading}
              </h2>
              <dl className="mt-3 space-y-3 text-[14px]">
                {currentDiagnosis.controlAndRisk.rootConstraint && (
                  <div>
                    <dt className="font-semibold text-[#1d1d1f]">
                      {copy.diagnoseRootConstraintLabel}
                    </dt>
                    <dd className="mt-0.5 text-[#555555]">
                      {currentDiagnosis.controlAndRisk.rootConstraint}
                    </dd>
                  </div>
                )}
                {currentDiagnosis.controlAndRisk.refereeRisk && (
                  <div>
                    <dt className="font-semibold text-[#1d1d1f]">
                      {copy.diagnoseRefereeLabel}
                    </dt>
                    <dd className="mt-0.5 text-[#555555]">
                      {currentDiagnosis.controlAndRisk.refereeRisk}
                    </dd>
                  </div>
                )}
                {currentDiagnosis.controlAndRisk.ruinRisk && (
                  <div>
                    <dt className="font-semibold text-[#1d1d1f]">
                      {copy.diagnoseRuinLabel}
                    </dt>
                    <dd className="mt-0.5 text-[#555555]">
                      {currentDiagnosis.controlAndRisk.ruinRisk}
                    </dd>
                  </div>
                )}
              </dl>
            </div>

            {/* 4. Common illusions & remaining unknowns */}
            {(currentDiagnosis.falsePositiveTrapsTriggered.length > 0 ||
              currentDiagnosis.openUnknowns.length > 0) && (
              <div className="mt-7 pt-6 border-t border-[#f0f0f0] grid grid-cols-1 sm:grid-cols-2 gap-6">
                {currentDiagnosis.falsePositiveTrapsTriggered.length > 0 && (
                  <div>
                    <h2 className="text-[13px] font-semibold text-[#9a3412]">
                      {copy.diagnoseTrapsHeading}
                    </h2>
                    <ul className="mt-2 space-y-1.5 text-[14px] leading-[1.45] text-[#555555]">
                      {currentDiagnosis.falsePositiveTrapsTriggered.map(
                        (trap, idx) => (
                          <li key={idx}>— {trap}</li>
                        )
                      )}
                    </ul>
                  </div>
                )}

                {currentDiagnosis.openUnknowns.length > 0 && (
                  <div>
                    <h2 className="text-[13px] font-semibold text-[#1d1d1f]">
                      {copy.diagnoseUnknownsHeading}
                    </h2>
                    <ul className="mt-2 space-y-1.5 text-[14px] leading-[1.45] text-[#555555]">
                      {currentDiagnosis.openUnknowns.map((unk, idx) => (
                        <li key={idx}>— {unk}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {/* Action footer */}
            <div className="mt-8 pt-6 border-t border-[#f0f0f0] flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-5">
                <button
                  type="button"
                  onClick={() => {
                    setStage('3B');
                    setErrorMessage(null);
                  }}
                  className="text-[14px] text-[#7a7a7a] hover:text-[#1d1d1f] py-2 cursor-pointer whitespace-nowrap"
                >
                  {copy.diagnoseEditObservationsAction}
                </button>

                {currentDiagnosis.falsificationStatus !==
                  'CLOSED_NON_REACTIVE' && (
                  <button
                    type="button"
                    onClick={() => handleCloseArenaAndPickNext(currentPond.id)}
                    className="text-[14px] text-[#7a7a7a] hover:text-[#1d1d1f] py-2 cursor-pointer whitespace-nowrap"
                  >
                    {copy.diagnoseCloseAndNextAction}
                  </button>
                )}

                {currentDiagnosis.falsificationStatus === 'VERIFIED_ACTIVE' && (
                  <button
                    type="button"
                    onClick={() => void handleProceedToProbe()}
                    className="text-[14px] text-[#0066cc] hover:underline py-2 cursor-pointer whitespace-nowrap"
                  >
                    {copy.diagnoseProceedProbeAction}
                  </button>
                )}
              </div>

              {currentDiagnosis.falsificationStatus ===
                'CLOSED_NON_REACTIVE' && (
                <button
                  type="button"
                  onClick={() => handleCloseArenaAndPickNext(currentPond.id)}
                  className="inline-flex items-center justify-center rounded-full bg-[#1d1d1f] text-[#ffffff] px-7 py-2.5 min-h-[44px] text-[15px] whitespace-nowrap shrink-0 cursor-pointer transition-transform duration-150 active:scale-[0.96]"
                >
                  {copy.diagnoseCloseAndNextAction}
                </button>
              )}

              {currentDiagnosis.falsificationStatus === 'NEEDS_MODE_D' && (
                <button
                  type="button"
                  onClick={() => void handleProceedToProbe()}
                  className="inline-flex items-center justify-center rounded-full bg-[#0066cc] text-[#ffffff] px-7 py-2.5 min-h-[44px] text-[15px] whitespace-nowrap shrink-0 cursor-pointer transition-transform duration-150 active:scale-[0.96]"
                >
                  {copy.diagnoseProceedProbeAction}
                </button>
              )}

              {currentDiagnosis.falsificationStatus === 'VERIFIED_ACTIVE' && (
                <button
                  type="button"
                  onClick={() => void handleFinalizeCoordinate(false)}
                  className="inline-flex items-center justify-center rounded-full bg-[#0066cc] text-[#ffffff] px-7 py-2.5 min-h-[44px] text-[15px] whitespace-nowrap shrink-0 cursor-pointer transition-transform duration-150 active:scale-[0.96]"
                >
                  {copy.diagnoseLockCoordinateAction}
                </button>
              )}
            </div>
          </motion.section>
        )}

        {/* STAGE 3D — SIMPLE REAL-LIFE QUESTIONS */}
        {!loadingText && stage === '3D' && currentPond && currentProbePlan && (
          <motion.section
            key={`stage-3d-${currentPond.id}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="mt-6 bg-[#ffffff] border border-[#e0e0e0] rounded-[18px] p-6 sm:p-9"
          >
            <p className="text-[13px] text-[#7a7a7a] tabular-nums">
              #{currentPond.sectorIndex} · {currentPond.arena}
            </p>
            <h1 className="mt-2 text-[26px] sm:text-[32px] font-semibold leading-[1.12] tracking-[-0.015em] text-[#1d1d1f] [text-wrap:balance]">
              {copy.probeTitle}
            </h1>
            <p className="mt-2.5 text-[15px] leading-[1.5] text-[#555555]">
              {currentProbePlan.whyProbingIsNeeded || copy.probeSubtitle}
            </p>

            {currentProbePlan.avoidHypotheticalsRule && (
              <p className="mt-3 text-[13px] leading-[1.5] text-[#7a7a7a]">
                {currentProbePlan.avoidHypotheticalsRule}
              </p>
            )}

            <div className="mt-7 pt-6 border-t border-[#f0f0f0]">
              <h2 className="text-[13px] font-semibold text-[#7a7a7a]">
                {copy.probeQuestionsHeading}
              </h2>
              <div className="mt-3 divide-y divide-[#f0f0f0]">
                {currentProbePlan.questions.map((q, idx) => (
                  <div key={idx} className="py-4">
                    {q.targetUnknown && (
                      <p className="text-[12px] text-[#7a7a7a]">
                        {q.targetUnknown}
                      </p>
                    )}
                    <p className="mt-1 text-[16px] font-semibold leading-[1.4] text-[#1d1d1f]">
                      “{q.question}”
                    </p>
                    {q.whatItTests && (
                      <p className="mt-1 text-[13px] leading-[1.45] text-[#555555]">
                        {q.whatItTests}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-6 pt-6 border-t border-[#f0f0f0] grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div>
                <h2 className="text-[13px] font-semibold text-[#1d1d1f]">
                  {copy.probeActiveSignalsHeading}
                </h2>
                <ul className="mt-2 space-y-1.5 text-[14px] leading-[1.45] text-[#333333]">
                  {currentProbePlan.activeSignalsToWatch.map((sig, idx) => (
                    <li key={idx}>— {sig}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h2 className="text-[13px] font-semibold text-[#9a3412]">
                  {copy.probeDefenseSignalsHeading}
                </h2>
                <ul className="mt-2 space-y-1.5 text-[14px] leading-[1.45] text-[#555555]">
                  {currentProbePlan.defenseReflexSignals.map((sig, idx) => (
                    <li key={idx}>— {sig}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="mt-7 pt-6 border-t border-[#f0f0f0]">
              <label
                htmlFor="mode-d-notes"
                className="block text-[15px] font-semibold text-[#1d1d1f]"
              >
                {copy.probeNotesLabel}
              </label>
              <textarea
                id="mode-d-notes"
                rows={4}
                value={currentProbeNotes}
                onChange={(e) =>
                  setProbeNotesByPond((prev) => ({
                    ...prev,
                    [currentPond.id]: e.target.value,
                  }))
                }
                placeholder={copy.probeNotesPlaceholder}
                className="mt-3 w-full rounded-[12px] border border-[#dcdce0] bg-[#fafafa] px-4 py-3 text-[15px] leading-[1.5] text-[#1d1d1f] placeholder:text-[#9a9aa0] focus:bg-[#ffffff] focus:border-[#0066cc] focus:outline-none resize-y"
              />
            </div>

            <div className="mt-8 pt-6 border-t border-[#f0f0f0] flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-5">
                <button
                  type="button"
                  onClick={() => {
                    setStage('3C');
                    setErrorMessage(null);
                  }}
                  className="text-[14px] text-[#7a7a7a] hover:text-[#1d1d1f] py-2 cursor-pointer whitespace-nowrap"
                >
                  {copy.probeBackToDiagnosisAction}
                </button>
                <button
                  type="button"
                  onClick={() => handleCloseArenaAndPickNext(currentPond.id)}
                  className="text-[14px] text-[#7a7a7a] hover:text-[#1d1d1f] py-2 cursor-pointer whitespace-nowrap"
                >
                  {copy.diagnoseCloseAndNextAction}
                </button>
              </div>

              <button
                type="button"
                disabled={!currentProbeNotes.trim()}
                onClick={() => void handleFinalizeCoordinate(true)}
                className="inline-flex items-center justify-center rounded-full bg-[#0066cc] disabled:bg-[#d2d2d7] text-[#ffffff] px-7 py-2.5 min-h-[44px] text-[15px] whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed transition-transform duration-150 active:scale-[0.96]"
              >
                {copy.probeFinalizeAction}
              </button>
            </div>
          </motion.section>
        )}

        {/* FINAL — 7-POINT PLAIN SUMMARY OR HONEST SKIP */}
        {!loadingText && stage === 'final' && currentPond && currentFinal && (
          <motion.section
            key={`stage-final-${currentPond.id}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="mt-6 bg-[#ffffff] border border-[#e0e0e0] rounded-[18px] p-6 sm:p-9"
          >
            <p className="text-[13px] text-[#7a7a7a] tabular-nums">
              #{currentPond.sectorIndex} · {currentPond.arena}
            </p>

            {currentFinal.verdict === 'VERIFIED_COORDINATE' &&
            currentFinal.coordinate ? (
              <>
                <div className="mt-2 flex flex-wrap items-baseline justify-between gap-4">
                  <div>
                    <h1 className="text-[26px] sm:text-[32px] font-semibold leading-[1.12] tracking-[-0.015em] text-[#1d1d1f]">
                      {copy.finalVerifiedTitle}
                    </h1>
                    <p className="mt-2 text-[15px] leading-[1.5] text-[#555555]">
                      {currentFinal.reason || copy.finalVerifiedSubtitle}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleCopyCoordinate()}
                    className="inline-flex items-center gap-1.5 text-[14px] text-[#0066cc] hover:underline py-2 min-h-[40px] cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {copiedCoordinate ? (
                      <Check className="h-3.5 w-3.5" strokeWidth={2} />
                    ) : (
                      <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
                    )}
                    <span>
                      {copiedCoordinate
                        ? copy.copiedLabel
                        : copy.copyCoordinateAction}
                    </span>
                  </button>
                </div>

                <dl className="mt-7 divide-y divide-[#f0f0f0] border-t border-[#f0f0f0]">
                  {(
                    [
                      ['brokenMechanism', currentFinal.coordinate.brokenMechanism],
                      ['costOfInaction', currentFinal.coordinate.costOfInaction],
                      ['currentCompensator', currentFinal.coordinate.currentCompensator],
                      ['alignedPlayerMap', currentFinal.coordinate.alignedPlayerMap],
                      [
                        'observedStateEvidence',
                        currentFinal.coordinate.observedStateEvidence,
                      ],
                      ['dominantBlockerOnA', currentFinal.coordinate.dominantBlockerOnA],
                      [
                        'falsificationCondition',
                        currentFinal.coordinate.falsificationCondition,
                      ],
                    ] as const
                  ).map(([fieldKey, value]) => (
                    <div key={fieldKey} className="py-4">
                      <dt className="text-[13px] font-semibold text-[#7a7a7a]">
                        {copy.coordinateFields[fieldKey]}
                      </dt>
                      <dd className="mt-1.5 text-[15px] leading-[1.55] text-[#1d1d1f]">
                        {value}
                      </dd>
                    </div>
                  ))}
                </dl>

                <div className="mt-8 pt-6 border-t border-[#f0f0f0] flex flex-wrap items-center justify-between gap-4">
                  <button
                    type="button"
                    onClick={() => {
                      setStage('3A');
                      setErrorMessage(null);
                    }}
                    className="text-[14px] text-[#0066cc] hover:underline py-2 cursor-pointer whitespace-nowrap"
                  >
                    {copy.returnToTriageAction}
                  </button>
                </div>
              </>
            ) : (
              <>
                <h1 className="mt-2 text-[26px] sm:text-[32px] font-semibold leading-[1.12] tracking-[-0.015em] text-[#1d1d1f]">
                  {copy.finalClosedTitle}
                </h1>
                <p className="mt-3 text-[15px] leading-[1.55] text-[#333333]">
                  {currentFinal.reason}
                </p>
                <p className="mt-2 text-[14px] leading-[1.5] text-[#7a7a7a]">
                  {copy.finalClosedSubtitle}
                </p>

                <div className="mt-8 pt-6 border-t border-[#f0f0f0] flex flex-wrap items-center justify-end gap-4">
                  <button
                    type="button"
                    onClick={() => handleCloseArenaAndPickNext(currentPond.id)}
                    className="inline-flex items-center justify-center rounded-full bg-[#1d1d1f] text-[#ffffff] px-7 py-2.5 min-h-[44px] text-[15px] whitespace-nowrap shrink-0 cursor-pointer transition-transform duration-150 active:scale-[0.96]"
                  >
                    {copy.switchNextWaitingAction}
                  </button>
                </div>
              </>
            )}
          </motion.section>
        )}
      </div>
    </main>
  );
}
