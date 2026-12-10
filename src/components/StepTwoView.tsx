import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Copy, Download } from 'lucide-react';
import { motion } from 'motion/react';
import {
  STEP_ONE_QUESTIONS,
  STEP_TWO_COPY,
  type Language,
} from '../data/stepOneContent';
import {
  TapBucketStage,
  type RevealStage,
  type StageSectorEvent,
} from './TapBucketStage';

interface AtlasSectorMeta {
  index: number;
  title: string;
  subClassCount: number;
  itemCount: number;
}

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
  eliminationReason: string;
  failedGates: string[];
  eliminatedSubClasses: string[];
  survivingPonds: SurvivingPond[];
}

interface ExitGateCheckItem {
  id: 'zero_solution_pollution' | 'zero_atlas_skipping' | 'real_reach_check';
  label: string;
  passed: boolean;
  note: string;
}

interface ExitGateResult {
  checks: ExitGateCheckItem[];
  removedPondIds: string[];
  terrainNormalization: Record<string, string>;
  finalSummary: string;
}

type PipelinePhase =
  | 'idle'
  | 'loading_atlas'
  | 'building_channi'
  | 'scanning'
  | 'exit_gate'
  | 'paused'
  | 'done'
  | 'error';

interface PersistedStepTwo {
  signature: string;
  language: Language;
  channi: ChanniProfile | null;
  sectorResults: SectorFilterResult[];
  exitGate: ExitGateResult | null;
}

interface StepTwoViewProps {
  language: Language;
  answers: Record<string, string>;
  onEditStep1: () => void;
  onContinueToStep3: () => void;
}

const STEP_TWO_STORAGE_KEY = 'mmb_step_two_state_v1';

function computeSignature(
  language: Language,
  answers: Record<string, string>
): string {
  const parts = STEP_ONE_QUESTIONS.map(
    (q) => `${q.id}:${(answers[q.id] ?? '').trim()}`
  );
  return `${language}::${parts.join('|')}`;
}

function readPersistedStepTwo(expectedSignature: string): PersistedStepTwo | null {
  try {
    const raw = window.localStorage.getItem(STEP_TWO_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedStepTwo>;
    if (parsed.signature !== expectedSignature) return null;
    return {
      signature: expectedSignature,
      language: parsed.language ?? 'en',
      channi: parsed.channi ?? null,
      sectorResults: Array.isArray(parsed.sectorResults)
        ? parsed.sectorResults
        : [],
      exitGate: parsed.exitGate ?? null,
    };
  } catch {
    return null;
  }
}

function writePersistedStepTwo(state: PersistedStepTwo) {
  try {
    window.localStorage.setItem(STEP_TWO_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

function escapeCsvCell(value: string): string {
  const safe = value.replace(/"/g, '""');
  return `"${safe}"`;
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

async function fetchJsonWithRetry<T>(
  url: string,
  init: RequestInit,
  signal: AbortSignal,
  options?: { maxAttempts?: number; timeoutMs?: number }
): Promise<T> {
  const maxAttempts = options?.maxAttempts ?? 6;
  const timeoutMs = options?.timeoutMs ?? 24_000;
  let lastError: Error = new Error(
    'Temporary connection hiccup with the server. Click Retry to continue right where you left off.'
  );

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    if (signal.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }

    const attemptController = new AbortController();
    const onParentAbort = () => attemptController.abort();
    signal.addEventListener('abort', onParentAbort, { once: true });
    const timeoutId = window.setTimeout(
      () => attemptController.abort(),
      timeoutMs
    );

    try {
      const response = await fetch(url, {
        ...init,
        signal: attemptController.signal,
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
          'The server briefly restarted or timed out. Click Retry to continue right where you left off.'
        );
        if (attempt < maxAttempts - 1) {
          await waitMs(800 + attempt * 900 + Math.random() * 350, signal);
          continue;
        }
        throw lastError;
      }

      let parsed: (T & { error?: string }) | null = null;
      try {
        parsed = JSON.parse(rawText) as T & { error?: string };
      } catch {
        lastError = new Error(
          'Received an incomplete response from the server. Click Retry to continue.'
        );
        if (attempt < maxAttempts - 1) {
          await waitMs(800 + attempt * 900, signal);
          continue;
        }
        throw lastError;
      }

      if (!response.ok) {
        const retryable =
          response.status === 408 ||
          response.status === 429 ||
          response.status === 500 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504 ||
          response.status >= 520;
        const msg = parsed?.error || `Server error (${response.status}).`;
        lastError = new Error(msg);
        if (retryable && attempt < maxAttempts - 1) {
          const baseWait = response.status === 429 ? 1400 : 800;
          await waitMs(baseWait + attempt * 950 + Math.random() * 400, signal);
          continue;
        }
        throw lastError;
      }

      return parsed as T;
    } catch (err) {
      if (signal.aborted) {
        throw new DOMException('Aborted', 'AbortError');
      }
      const isAttemptTimeout =
        err instanceof Error && err.name === 'AbortError';
      lastError = isAttemptTimeout
        ? new Error(
            'A request took longer than expected. Click Retry to continue right where you left off.'
          )
        : err instanceof Error
          ? err
          : new Error('Temporary network error. Click Retry to continue.');
      if (attempt < maxAttempts - 1) {
        await waitMs(750 + attempt * 900 + Math.random() * 350, signal);
        continue;
      }
      throw lastError;
    } finally {
      window.clearTimeout(timeoutId);
      signal.removeEventListener('abort', onParentAbort);
    }
  }

  throw lastError;
}

export function StepTwoView({
  language,
  answers,
  onEditStep1,
  onContinueToStep3,
}: StepTwoViewProps) {
  const copy = STEP_TWO_COPY[language];
  const signature = useMemo(
    () => computeSignature(language, answers),
    [language, answers]
  );

  const [initialCache] = useState<PersistedStepTwo | null>(() =>
    readPersistedStepTwo(signature)
  );

  const [atlasSectors, setAtlasSectors] = useState<AtlasSectorMeta[]>([]);
  const [totalSectors, setTotalSectors] = useState<number>(160);
  const [channi, setChanni] = useState<ChanniProfile | null>(
    initialCache?.channi ?? null
  );
  const [sectorResults, setSectorResults] = useState<SectorFilterResult[]>(
    initialCache?.sectorResults ?? []
  );
  const [exitGate, setExitGate] = useState<ExitGateResult | null>(
    initialCache?.exitGate ?? null
  );
  const [phase, setPhase] = useState<PipelinePhase>(() =>
    initialCache?.exitGate ? 'done' : 'idle'
  );
  const [revealStage, setRevealStage] = useState<RevealStage>(() =>
    initialCache?.exitGate ? 'revealed' : 'working'
  );
  const [activeSectorLabel, setActiveSectorLabel] = useState<string>('');
  const [activeSectorTitle, setActiveSectorTitle] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const [isSheetPeekOpen, setIsSheetPeekOpen] = useState<boolean>(false);
  const [selectedTerrain, setSelectedTerrain] = useState<string>('ALL');
  const [copiedSheet, setCopiedSheet] = useState<boolean>(false);

  const runTokenRef = useRef<number>(0);
  const pausedRef = useRef<boolean>(false);
  const abortRef = useRef<AbortController | null>(null);
  const revealTimerRef = useRef<number | null>(null);

  const channiRef = useRef<ChanniProfile | null>(channi);
  channiRef.current = channi;

  const sectorResultsRef = useRef<SectorFilterResult[]>(sectorResults);
  sectorResultsRef.current = sectorResults;

  const exitGateRef = useRef<ExitGateResult | null>(exitGate);
  exitGateRef.current = exitGate;

  // Persist Step 2 progress whenever it advances
  useEffect(() => {
    writePersistedStepTwo({
      signature,
      language,
      channi,
      sectorResults,
      exitGate,
    });
  }, [signature, language, channi, sectorResults, exitGate]);

  const hasAnyAnswers = useMemo(
    () => Object.values(answers).some((val) => val.trim().length > 0),
    [answers]
  );

  const qaPairs = useMemo(
    () =>
      STEP_ONE_QUESTIONS.map((q) => ({
        id: q.id,
        roundNumber: q.roundNumber,
        question: q.prompt[language],
        answer: (answers[q.id] ?? '').trim() || 'nothing',
      })),
    [language, answers]
  );

  const runPipeline = useCallback(
    async (options?: { forceReset?: boolean }) => {
      if (!hasAnyAnswers) {
        setErrorMessage(
          'Your Step 1 answers are empty. Click "Edit Step 1 answers" above to fill them in first.'
        );
        setPhase('error');
        return;
      }

      const token = runTokenRef.current + 1;
      runTokenRef.current = token;
      pausedRef.current = false;

      if (abortRef.current) {
        abortRef.current.abort();
      }
      const controller = new AbortController();
      abortRef.current = controller;

      setErrorMessage(null);

      let workingChanni = options?.forceReset ? null : channiRef.current;
      let workingResults = options?.forceReset ? [] : [...sectorResultsRef.current];
      let workingExitGate = options?.forceReset ? null : exitGateRef.current;

      if (options?.forceReset) {
        if (revealTimerRef.current !== null) {
          window.clearTimeout(revealTimerRef.current);
          revealTimerRef.current = null;
        }
        setChanni(null);
        setSectorResults([]);
        setExitGate(null);
        setSelectedTerrain('ALL');
        setRevealStage('working');
        setIsSheetPeekOpen(false);
      }

      if (workingExitGate && workingResults.length >= 160) {
        setPhase('done');
        setRevealStage('revealed');
        return;
      }

      try {
        // 1. Load 160-sector Atlas metadata
        setPhase('loading_atlas');
        const atlasData = await fetchJsonWithRetry<{
          configured?: boolean;
          keyCount?: number;
          activeMistralKeyCount?: number;
          hasGeminiFallback?: boolean;
          totalSectors?: number;
          sectors?: AtlasSectorMeta[];
        }>('/api/step2/atlas', { method: 'GET' }, controller.signal);

        if (!atlasData.configured) {
          throw new Error(
            'AI keys are not configured yet. Add MISTRAL_API_KEYS in AI Studio Settings → Secrets, then click Retry.'
          );
        }

        const sectors = atlasData.sectors ?? [];
        if (runTokenRef.current !== token) return;
        setAtlasSectors(sectors);
        setTotalSectors(sectors.length || 160);

        // 2. Stage 2A — Build & Verify Channi
        if (!workingChanni) {
          setPhase('building_channi');
          const channiJson = await fetchJsonWithRetry<{
            channi?: ChanniProfile;
          }>(
            '/api/step2/channi',
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ language, qaPairs }),
            },
            controller.signal
          );
          if (!channiJson.channi) {
            throw new Error('Could not build your Stage 2A filter gates.');
          }
          if (runTokenRef.current !== token) return;
          workingChanni = channiJson.channi;
          setChanni(workingChanni);
        }

        // 3. Stage 2B & 2C — High-speed sliding-window worker pool (4 sectors per AI call, 3-4 parallel workers, automatic single-sector fallback)
        setPhase('scanning');
        const completedMap = new Map<number, SectorFilterResult>();
        for (const item of workingResults) {
          completedMap.set(item.sectorIndex, item);
        }

        const commitResults = (items: SectorFilterResult[]) => {
          if (items.length === 0 || runTokenRef.current !== token) return;
          for (const item of items) {
            completedMap.set(item.sectorIndex, item);
          }
          workingResults = Array.from(completedMap.values()).sort(
            (a, b) => a.sectorIndex - b.sectorIndex
          );
          setSectorResults(workingResults);
        };

        const pendingSectors = sectors.filter(
          (sector) => !completedMap.has(sector.index)
        );

        const batchSize = 4;
        const chunks: AtlasSectorMeta[][] = [];
        for (let i = 0; i < pendingSectors.length; i += batchSize) {
          chunks.push(pendingSectors.slice(i, i + batchSize));
        }

        const healthyMistral =
          atlasData.activeMistralKeyCount ?? atlasData.keyCount ?? 0;
        const workerCount = Math.min(
          chunks.length || 1,
          healthyMistral >= 3 ? 4 : 3
        );

        let nextChunkIdx = 0;
        let firstWorkerError: Error | null = null;

        const runSingleSectorFallback = async (
          sector: AtlasSectorMeta
        ): Promise<SectorFilterResult> => {
          const json = await fetchJsonWithRetry<{
            result?: SectorFilterResult;
          }>(
            '/api/step2/filter-sector',
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                language,
                sectorIndex: sector.index,
                channi: workingChanni,
              }),
            },
            controller.signal,
            { maxAttempts: 5, timeoutMs: 24_000 }
          );
          if (!json.result) {
            throw new Error(`Failed while checking sector #${sector.index}.`);
          }
          return json.result;
        };

        const worker = async () => {
          while (!firstWorkerError) {
            if (runTokenRef.current !== token || pausedRef.current) {
              return;
            }
            const chunkIndex = nextChunkIdx;
            if (chunkIndex >= chunks.length) {
              return;
            }
            nextChunkIdx += 1;

            const chunk = chunks[chunkIndex];
            const lead = chunk[0];
            setActiveSectorLabel(
              `${lead.index} / ${sectors.length} · ${lead.title}`
            );
            setActiveSectorTitle(lead.title);

            try {
              const json = await fetchJsonWithRetry<{
                results?: SectorFilterResult[];
              }>(
                '/api/step2/filter-sectors',
                {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    language,
                    sectorIndices: chunk.map((s) => s.index),
                    channi: workingChanni,
                  }),
                },
                controller.signal,
                { maxAttempts: 4, timeoutMs: 24_000 }
              );

              if (runTokenRef.current !== token) return;

              const returned = Array.isArray(json.results) ? json.results : [];
              commitResults(returned);

              // Guarantee zero skipping: if model omitted any sector in the batch, fetch it immediately via single-sector fallback
              const returnedSet = new Set(returned.map((r) => r.sectorIndex));
              const missing = chunk.filter((s) => !returnedSet.has(s.index));
              for (const missingSector of missing) {
                if (runTokenRef.current !== token || pausedRef.current) return;
                const single = await runSingleSectorFallback(missingSector);
                commitResults([single]);
              }
            } catch (batchErr) {
              if (
                batchErr instanceof Error &&
                batchErr.name === 'AbortError'
              ) {
                return;
              }
              // Resilient fallback: split the failed batch into individual sector calls before giving up
              try {
                for (const sector of chunk) {
                  if (runTokenRef.current !== token || pausedRef.current) {
                    return;
                  }
                  if (completedMap.has(sector.index)) continue;
                  const single = await runSingleSectorFallback(sector);
                  commitResults([single]);
                }
              } catch (singleErr) {
                if (
                  singleErr instanceof Error &&
                  singleErr.name === 'AbortError'
                ) {
                  return;
                }
                firstWorkerError =
                  singleErr instanceof Error
                    ? singleErr
                    : new Error('Temporary issue while scanning sectors.');
                controller.abort();
                return;
              }
            }
          }
        };

        await Promise.all(Array.from({ length: workerCount }, () => worker()));

        if (firstWorkerError) {
          throw firstWorkerError;
        }

        if (runTokenRef.current !== token || pausedRef.current) {
          if (pausedRef.current && runTokenRef.current === token) {
            setPhase('paused');
          }
          return;
        }

        // 4. Stage 2D — Exit Gate (3 Sanity Checks + Terrain Grouping Consolidation)
        setPhase('exit_gate');
        setActiveSectorLabel('');
        setActiveSectorTitle('');

        const allSurvivingPonds = workingResults.flatMap(
          (r) => r.survivingPonds
        );
        const eliminatedCount = workingResults.filter(
          (r) => r.status === 'eliminated'
        ).length;

        const exitJson = await fetchJsonWithRetry<{
          exitGate?: ExitGateResult;
        }>(
          '/api/step2/exit-gate',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              language,
              channi: workingChanni,
              totalScanned: workingResults.length,
              eliminatedCount,
              survivingPonds: allSurvivingPonds,
            }),
          },
          controller.signal
        );

        if (!exitJson.exitGate) {
          throw new Error('Could not complete Stage 2D exit checks.');
        }

        if (runTokenRef.current !== token) return;
        workingExitGate = exitJson.exitGate;
        setExitGate(workingExitGate);
        setPhase('done');
        setRevealStage('zooming');
        if (revealTimerRef.current !== null) {
          window.clearTimeout(revealTimerRef.current);
        }
        revealTimerRef.current = window.setTimeout(() => {
          revealTimerRef.current = null;
          setRevealStage('revealed');
        }, 880);
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return;
        }
        if (runTokenRef.current !== token) return;
        setErrorMessage(
          err instanceof Error ? err.message : 'Something went wrong in Step 2.'
        );
        setPhase('error');
      }
    },
    [hasAnyAnswers, language, qaPairs]
  );

  // Start automatically on mount if not already completed
  useEffect(() => {
    if (phase === 'idle') {
      void runPipeline();
    }
    return () => {
      if (abortRef.current) {
        abortRef.current.abort();
      }
      if (revealTimerRef.current !== null) {
        window.clearTimeout(revealTimerRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handlePause = () => {
    pausedRef.current = true;
    if (abortRef.current) {
      abortRef.current.abort();
    }
    setPhase('paused');
  };

  const handleResume = () => {
    void runPipeline();
  };

  const handleRerun = () => {
    void runPipeline({ forceReset: true });
  };

  // Final normalized ponds (live during scan, refined after Stage 2D exit gate)
  const finalPonds = useMemo(() => {
    const removedSet = new Set(exitGate?.removedPondIds ?? []);
    const normalization = exitGate?.terrainNormalization ?? {};
    const list: SurvivingPond[] = [];
    for (const sector of sectorResults) {
      for (const pond of sector.survivingPonds) {
        if (removedSet.has(pond.id)) continue;
        list.push({
          ...pond,
          terrainGroup: normalization[pond.terrainGroup] ?? pond.terrainGroup,
        });
      }
    }
    return list;
  }, [sectorResults, exitGate]);

  const terrainGroups = useMemo(() => {
    const counts = new Map<string, number>();
    for (const pond of finalPonds) {
      counts.set(pond.terrainGroup, (counts.get(pond.terrainGroup) ?? 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [finalPonds]);

  const visiblePonds = useMemo(() => {
    if (selectedTerrain === 'ALL') return finalPonds;
    return finalPonds.filter((p) => p.terrainGroup === selectedTerrain);
  }, [finalPonds, selectedTerrain]);

  const eliminatedSectorsCount = useMemo(
    () => sectorResults.filter((r) => r.status === 'eliminated').length,
    [sectorResults]
  );

  const sectorEvents = useMemo<StageSectorEvent[]>(
    () =>
      sectorResults.map((r) => ({
        sectorIndex: r.sectorIndex,
        sectorTitle: r.sectorTitle,
        status: r.status,
        pondLabels: r.survivingPonds.map((p) => p.arena || r.sectorTitle),
      })),
    [sectorResults]
  );

  const isRunning =
    phase === 'loading_atlas' ||
    phase === 'building_channi' ||
    phase === 'scanning' ||
    phase === 'exit_gate';

  const progressRatio = useMemo(() => {
    if (phase === 'done') return 1;
    if (phase === 'loading_atlas') return 0.03;
    if (phase === 'building_channi') return 0.07;
    if (phase === 'exit_gate') return 0.97;
    if (totalSectors <= 0) return 0;
    const scanShare = (sectorResults.length / totalSectors) * 0.88;
    return Math.min(0.95, 0.07 + scanShare);
  }, [phase, sectorResults.length, totalSectors]);

  const liveStatusText = useMemo(() => {
    if (phase === 'loading_atlas') return copy.stageAtlas;
    if (phase === 'building_channi') return copy.stageChanni;
    if (phase === 'scanning') {
      return activeSectorLabel
        ? `${copy.stageScanning} ${activeSectorLabel}`
        : `${copy.stageScanning} ${sectorResults.length + 1} / ${totalSectors}...`;
    }
    if (phase === 'exit_gate') return copy.stageExitGate;
    if (phase === 'paused') return copy.stagePaused;
    if (phase === 'done') return copy.stageDone;
    if (phase === 'error') return errorMessage || 'Paused due to an error.';
    return copy.stageAtlas;
  }, [
    phase,
    copy,
    activeSectorLabel,
    sectorResults.length,
    totalSectors,
    errorMessage,
  ]);

  const handleCopySheet = async () => {
    const lines = [
      'Sector # | Sector | Player 2 Arena | Active Reach Pipe | Wallet-Holder | Terrain Group',
      ...finalPonds.map(
        (p) =>
          `${p.sectorIndex} | ${p.sectorTitle} | ${p.arena} | ${p.reachPipe} | ${p.walletHolder} | ${p.terrainGroup}`
      ),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedSheet(true);
      window.setTimeout(() => setCopiedSheet(false), 2000);
    } catch {
      setCopiedSheet(false);
    }
  };

  const handleDownloadCsv = () => {
    const header = [
      'Sector #',
      'Sector Title',
      'Player 2 Arena',
      'Active Reach Pipe',
      'Wallet-Holder',
      'Terrain Group',
    ].join(',');
    const rows = finalPonds.map((p) =>
      [
        String(p.sectorIndex),
        escapeCsvCell(p.sectorTitle),
        escapeCsvCell(p.arena),
        escapeCsvCell(p.reachPipe),
        escapeCsvCell(p.walletHolder),
        escapeCsvCell(p.terrainGroup),
      ].join(',')
    );
    const blob = new Blob([[header, ...rows].join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'mind-my-business-step2-sheet.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Ultra-minimal blank canvas while Step 2 is working — never clips the tap on shorter viewports
  if (revealStage !== 'revealed') {
    return (
      <main className="min-h-screen w-full bg-[#ffffff] text-[#1d1d1f] flex flex-col items-center px-4 py-4 sm:py-6 overflow-x-hidden">
        <div className="my-auto w-full flex flex-col items-center">
          <TapBucketStage
            phase={phase}
            revealStage={revealStage}
            activeSectorTitle={activeSectorTitle}
            sectorEvents={sectorEvents}
            checkedCount={sectorResults.length}
            totalSectors={totalSectors}
          />

          {/* Single whisper-quiet status/control line only */}
          {revealStage === 'working' && phase !== 'error' && (
            <div className="mt-2 flex items-center justify-center gap-3 text-[13px] tabular-nums text-[#8e8e93]">
              {phase === 'scanning' ? (
                <span>
                  {sectorResults.length} / {totalSectors}
                </span>
              ) : phase === 'paused' ? (
                <span>
                  {sectorResults.length} / {totalSectors}
                </span>
              ) : (
                <span className="mmb-shimmer-text">
                  {phase === 'exit_gate' ? 'Verifying…' : 'Preparing…'}
                </span>
              )}

              {isRunning && (
                <>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={handlePause}
                    className="text-[#8e8e93] hover:text-[#1d1d1f] transition-colors cursor-pointer"
                  >
                    {copy.pauseLabel}
                  </button>
                </>
              )}

              {phase === 'paused' && (
                <>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={handleResume}
                    className="text-[#0066cc] hover:underline cursor-pointer"
                  >
                    {copy.resumeLabel}
                  </button>
                </>
              )}
            </div>
          )}

          {/* Quiet minimal error recovery only if something stops */}
          {revealStage === 'working' && phase === 'error' && errorMessage && (
            <div
              role="alert"
              className="mt-3 w-full max-w-[440px] flex flex-col items-center text-center gap-3 px-4"
            >
              {sectorResults.length > 0 && (
                <p className="text-[12px] tabular-nums text-[#8e8e93]">
                  {sectorResults.length} / {totalSectors}
                </p>
              )}
              <p className="w-full break-words text-[14px] leading-[1.45] text-[#7a7a7a]">
                {errorMessage}
              </p>
              <div className="flex items-center gap-4">
                {!hasAnyAnswers && (
                  <button
                    type="button"
                    onClick={() => {
                      if (abortRef.current) abortRef.current.abort();
                      onEditStep1();
                    }}
                    className="text-[14px] text-[#0066cc] hover:underline cursor-pointer"
                  >
                    {copy.backToStep1}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleResume}
                  className="inline-flex items-center justify-center rounded-full bg-[#0066cc] text-[#ffffff] px-6 py-2.5 min-h-[42px] text-[14px] whitespace-nowrap cursor-pointer transition-transform duration-150 active:scale-[0.95] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0071e3]"
                >
                  {copy.retryLabel}
                </button>
              </div>
            </div>
          )}
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen w-full bg-[#f5f5f7] text-[#1d1d1f] px-4 py-10 sm:px-8 sm:py-14">
      <div className="mx-auto w-full max-w-[960px]">
        {/* Quiet minimal header once revealed */}
        <header className="flex flex-wrap items-baseline justify-between gap-4">
          <h1 className="text-[30px] sm:text-[38px] font-semibold leading-[1.1] tracking-[-0.015em] text-[#1d1d1f]">
            {copy.doneTitle}
          </h1>

          <div className="flex items-center gap-5 text-[14px]">
            <button
              type="button"
              aria-expanded={isExpanded}
              onClick={() => setIsExpanded((prev) => !prev)}
              className="inline-flex items-center gap-1 text-[#7a7a7a] hover:text-[#1d1d1f] py-1 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>
                {sectorResults.length} / {totalSectors}
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform duration-200 ${
                  isExpanded ? 'rotate-180' : ''
                }`}
                strokeWidth={1.75}
              />
            </button>

            <button
              type="button"
              onClick={handleRerun}
              className="text-[#7a7a7a] hover:text-[#1d1d1f] py-1 cursor-pointer whitespace-nowrap shrink-0"
            >
              {copy.rerunLabel}
            </button>

            <button
              type="button"
              onClick={() => {
                if (abortRef.current) abortRef.current.abort();
                onEditStep1();
              }}
              className="text-[#0066cc] hover:underline py-1 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0071e3] rounded-[6px]"
            >
              {copy.backToStep1}
            </button>
          </div>
        </header>

        {/* Optional expandable trace drawer — hidden by default */}
        {isExpanded && (
          <section
            aria-label="Step 2 verification details"
            className="mt-6 bg-[#ffffff] border border-[#e0e0e0] rounded-[18px] px-6 py-6 space-y-8"
          >
            {channi && (
              <div>
                <h2 className="text-[14px] font-semibold leading-[1.29] tracking-[-0.015em] text-[#1d1d1f]">
                  {copy.channiHeading}
                </h2>
                {channi.summary && (
                  <p className="mt-2 text-[15px] leading-[1.5] text-[#333333]">
                    {channi.summary}
                  </p>
                )}

                {channi.gates.length > 0 && (
                  <div className="mt-4 divide-y divide-[#f0f0f0] border-t border-[#f0f0f0]">
                    {channi.gates.map((gate) => (
                      <div
                        key={gate.id}
                        className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-2 text-[14px]"
                      >
                        <div className="font-semibold text-[#1d1d1f]">
                          {gate.name}
                        </div>
                        <div className="text-[#7a7a7a]">{gate.hardLimit}</div>
                        <div className="text-[#333333]">{gate.allowedScope}</div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4 border-t border-[#f0f0f0]">
                  {channi.hardConstraints.length > 0 && (
                    <div>
                      <p className="text-[13px] font-semibold text-[#1d1d1f]">
                        {copy.hardLimitsHeading}
                      </p>
                      <ul className="mt-2 space-y-1.5 text-[14px] text-[#333333]">
                        {channi.hardConstraints.map((item, idx) => (
                          <li key={idx}>— {item}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {channi.softConstraintsFlagged.length > 0 && (
                    <div>
                      <p className="text-[13px] font-semibold text-[#1d1d1f]">
                        {copy.softLimitsHeading}
                      </p>
                      <ul className="mt-2 space-y-1.5 text-[14px] text-[#7a7a7a]">
                        {channi.softConstraintsFlagged.map((item, idx) => (
                          <li key={idx}>— {item}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                {channi.activeReachPipes.length > 0 && (
                  <div className="mt-4 pt-4 border-t border-[#f0f0f0]">
                    <p className="text-[13px] font-semibold text-[#1d1d1f]">
                      {copy.reachPipesHeading}
                    </p>
                    <p className="mt-1.5 text-[14px] text-[#333333]">
                      {channi.activeReachPipes.join(' · ')}
                    </p>
                  </div>
                )}

                {channi.verificationNote && (
                  <p className="mt-4 text-[13px] leading-[1.45] text-[#7a7a7a]">
                    {channi.verificationNote}
                  </p>
                )}
              </div>
            )}

            {sectorResults.length > 0 && (
              <div className="pt-6 border-t border-[#f0f0f0]">
                <div className="flex items-center justify-between gap-4">
                  <h2 className="text-[14px] font-semibold leading-[1.29] tracking-[-0.015em] text-[#1d1d1f]">
                    {copy.scanLogHeading}
                  </h2>
                  <span className="text-[13px] tabular-nums text-[#7a7a7a]">
                    {sectorResults.length} / {atlasSectors.length || totalSectors}
                  </span>
                </div>

                <div className="mt-3 max-h-[280px] overflow-y-auto divide-y divide-[#f0f0f0] border-t border-[#f0f0f0]">
                  {[...sectorResults].reverse().map((item) => (
                    <div
                      key={item.sectorIndex}
                      className="py-2.5 flex flex-col sm:flex-row sm:items-baseline justify-between gap-1.5 text-[13px]"
                    >
                      <div className="text-[#1d1d1f]">
                        <span className="tabular-nums text-[#7a7a7a] mr-2">
                          #{item.sectorIndex}
                        </span>
                        <span className="font-semibold">{item.sectorTitle}</span>
                      </div>
                      <div className="text-[#7a7a7a] sm:text-right max-w-[420px]">
                        <span
                          className={
                            item.status === 'passed'
                              ? 'text-[#0066cc] font-semibold'
                              : 'text-[#7a7a7a]'
                          }
                        >
                          {item.status === 'passed'
                            ? `${copy.passedTag} (${item.survivingPonds.length})`
                            : copy.eliminatedTag}
                        </span>
                        {item.eliminationReason && (
                          <span className="ml-2">
                            — {item.eliminationReason}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {exitGate && exitGate.checks.length > 0 && (
              <div className="pt-6 border-t border-[#f0f0f0]">
                <h2 className="text-[14px] font-semibold leading-[1.29] tracking-[-0.015em] text-[#1d1d1f]">
                  {copy.exitGateHeading}
                </h2>
                <div className="mt-3 divide-y divide-[#f0f0f0] border-t border-[#f0f0f0]">
                  {exitGate.checks.map((chk) => (
                    <div key={chk.id} className="py-3">
                      <p className="text-[14px] font-semibold text-[#1d1d1f]">
                        {chk.label}{' '}
                        <span className="font-normal text-[#7a7a7a]">
                          · {chk.passed ? 'OK' : 'Adjusted'}
                        </span>
                      </p>
                      <p className="mt-1 text-[14px] text-[#7a7a7a]">
                        {chk.note}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* Revealed Playable Arenas Sheet */}
        <motion.section
          key="revealed-arenas-sheet"
          aria-labelledby="sheet-heading"
          initial={{ opacity: 0, y: 18, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
          className="mt-6 bg-[#ffffff] border border-[#e0e0e0] rounded-[18px] p-6 sm:p-8"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2
                id="sheet-heading"
                className="text-[21px] font-semibold leading-[1.19] tracking-[-0.01em] text-[#1d1d1f]"
              >
                {copy.sheetHeading}
              </h2>
              {exitGate?.finalSummary && (
                <p className="mt-1.5 text-[14px] leading-[1.43] text-[#7a7a7a] max-w-[620px]">
                  {exitGate.finalSummary}
                </p>
              )}
            </div>

            {finalPonds.length > 0 && (
              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={handleCopySheet}
                  className="inline-flex items-center gap-1.5 text-[14px] text-[#0066cc] hover:underline py-2 min-h-[40px] cursor-pointer whitespace-nowrap shrink-0"
                >
                  {copiedSheet ? (
                    <Check className="h-3.5 w-3.5" strokeWidth={2} />
                  ) : (
                    <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
                  )}
                  <span>
                    {copiedSheet ? copy.copiedLabel : copy.copySheetLabel}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadCsv}
                  className="inline-flex items-center gap-1.5 text-[14px] text-[#0066cc] hover:underline py-2 min-h-[40px] cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>{copy.downloadCsvLabel}</span>
                </button>

                <button
                  type="button"
                  onClick={onContinueToStep3}
                  className="inline-flex items-center justify-center rounded-full bg-[#0066cc] text-[#ffffff] px-6 py-2.5 min-h-[42px] text-[14px] whitespace-nowrap shrink-0 cursor-pointer transition-transform duration-150 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0071e3]"
                >
                  {copy.continueToStep3}
                </button>
              </div>
            )}
          </div>

          {/* Interactive Terrain Filter Controls */}
          {terrainGroups.length > 1 && (
            <div
              role="tablist"
              aria-label="Terrain groups"
              className="mt-5 flex flex-wrap items-center gap-1.5 pt-4 border-t border-[#f0f0f0]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={selectedTerrain === 'ALL'}
                onClick={() => setSelectedTerrain('ALL')}
                className={`px-3.5 py-1.5 min-h-[36px] text-[13px] rounded-[8px] cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  selectedTerrain === 'ALL'
                    ? 'bg-[#1d1d1f] text-[#ffffff]'
                    : 'bg-[#f5f5f7] text-[#333333] hover:text-[#1d1d1f]'
                }`}
              >
                {copy.allTerrainsLabel} ({finalPonds.length})
              </button>

              {terrainGroups.map(([group, count]) => (
                <button
                  key={group}
                  type="button"
                  role="tab"
                  aria-selected={selectedTerrain === group}
                  onClick={() => setSelectedTerrain(group)}
                  className={`px-3.5 py-1.5 min-h-[36px] text-[13px] rounded-[8px] cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                    selectedTerrain === group
                      ? 'bg-[#1d1d1f] text-[#ffffff]'
                      : 'bg-[#f5f5f7] text-[#333333] hover:text-[#1d1d1f]'
                  }`}
                >
                  {group} ({count})
                </button>
              ))}
            </div>
          )}

          {/* Sheet Body */}
          {visiblePonds.length === 0 ? (
            <div className="mt-6 pt-8 pb-4 border-t border-[#f0f0f0] text-center">
              <p className="text-[15px] leading-[1.5] text-[#7a7a7a]">
                {copy.sheetEmptyDone}
              </p>
            </div>
          ) : (
            <div className="mt-6 border-t border-[#f0f0f0]">
              {/* Desktop column header */}
              <div className="hidden md:grid md:grid-cols-12 gap-4 py-3 text-[12px] font-semibold tracking-[-0.01em] text-[#7a7a7a] border-b border-[#f0f0f0]">
                <div className="col-span-4">{copy.colArena}</div>
                <div className="col-span-3">{copy.colReach}</div>
                <div className="col-span-3">{copy.colWallet}</div>
                <div className="col-span-2">{copy.colTerrain}</div>
              </div>

              <div className="divide-y divide-[#f0f0f0]">
                {visiblePonds.map((pond) => (
                  <motion.article
                    key={pond.id}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                    className="py-4 grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-4 items-start"
                  >
                    <div className="md:col-span-4">
                      <p className="text-[12px] leading-[1.35] text-[#7a7a7a] tabular-nums">
                        #{pond.sectorIndex} · {pond.sectorTitle}
                      </p>
                      <p className="mt-1 text-[16px] font-semibold leading-[1.35] text-[#1d1d1f]">
                        {pond.arena}
                      </p>
                    </div>

                    <div className="md:col-span-3">
                      <p className="md:hidden text-[12px] text-[#7a7a7a]">
                        {copy.colReach}
                      </p>
                      <p className="text-[14px] leading-[1.45] text-[#333333]">
                        {pond.reachPipe}
                      </p>
                    </div>

                    <div className="md:col-span-3">
                      <p className="md:hidden text-[12px] text-[#7a7a7a]">
                        {copy.colWallet}
                      </p>
                      <p className="text-[14px] leading-[1.45] text-[#333333]">
                        {pond.walletHolder}
                      </p>
                    </div>

                    <div className="md:col-span-2">
                      <p className="md:hidden text-[12px] text-[#7a7a7a]">
                        {copy.colTerrain}
                      </p>
                      <p className="text-[14px] leading-[1.45] text-[#7a7a7a]">
                        {pond.terrainGroup}
                      </p>
                    </div>
                  </motion.article>
                ))}
              </div>
            </div>
          )}
        </motion.section>
      </div>
    </main>
  );
}
