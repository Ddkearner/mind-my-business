import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  WaterPhysicsCanvas,
  type PassImpactEvent,
  type SplashEvent,
} from './WaterPhysicsCanvas';

export const TAP_IMAGE_SRC = '/assets/aistudio/image_62ee5d27.png';
export const BUCKET_IMAGE_SRC = '/assets/aistudio/image_5aa65b8d.png';

const decodedImageCache = new Set<string>();

export function preloadTapBucketAssets(): void {
  if (typeof window === 'undefined') return;
  for (const src of [TAP_IMAGE_SRC, BUCKET_IMAGE_SRC]) {
    if (decodedImageCache.has(src)) continue;
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
    if (typeof img.decode === 'function') {
      img
        .decode()
        .then(() => {
          decodedImageCache.add(src);
        })
        .catch(() => {
          // Ignore prefetch errors; component onLoad handles readiness
        });
    }
  }
}

export type TapBucketPhase =
  | 'idle'
  | 'loading_atlas'
  | 'building_channi'
  | 'scanning'
  | 'exit_gate'
  | 'paused'
  | 'done'
  | 'error';

export type RevealStage = 'working' | 'zooming' | 'revealed';

export interface StageSectorEvent {
  sectorIndex: number;
  sectorTitle: string;
  status: 'passed' | 'eliminated';
  pondLabels: string[];
}

interface FloatingPill {
  id: string;
  label: string;
  kind: 'pass' | 'reject' | 'verify_eject';
  side: -1 | 1;
  drift: number;
}

interface TapBucketStageProps {
  phase: TapBucketPhase;
  revealStage: RevealStage;
  activeSectorTitle: string;
  sectorEvents: StageSectorEvent[];
  checkedCount: number;
  totalSectors: number;
}

function formatShortCategory(raw: string): string {
  const cleaned = raw
    .replace(/^\d+\s*[./:-]\s*/, '')
    .replace(/\([^)]*\)/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return 'Sector';

  const isMostlyUpper =
    cleaned.length > 4 && cleaned === cleaned.toUpperCase();
  const readable = isMostlyUpper
    ? cleaned
        .toLowerCase()
        .replace(/\b([a-z])/g, (m) => m.toUpperCase())
        .replace(/\b(And|Of|In|For|The|To|With)\b/g, (m) => m.toLowerCase())
        .replace(/^\w/, (m) => m.toUpperCase())
        .replace(/\bD2c\b/g, 'D2C')
        .replace(/\bB2b\b/g, 'B2B')
        .replace(/\bAi\b/g, 'AI')
        .replace(/\bIt\b/g, 'IT')
        .replace(/\bHr\b/g, 'HR')
        .replace(/\bEv\b/g, 'EV')
    : cleaned;

  const firstPart = readable.split(/\s*[&/,–—-]\s*/)[0]?.trim() || readable;
  if (firstPart.length >= 6 && firstPart.length <= 22) {
    return firstPart;
  }
  if (readable.length <= 22) {
    return readable;
  }
  return `${readable.slice(0, 20).trim()}…`;
}

export function TapBucketStage({
  phase,
  revealStage,
  activeSectorTitle,
  sectorEvents,
  checkedCount,
  totalSectors,
}: TapBucketStageProps) {
  const [tapLoaded, setTapLoaded] = useState<boolean>(() =>
    decodedImageCache.has(TAP_IMAGE_SRC)
  );
  const [bucketLoaded, setBucketLoaded] = useState<boolean>(() =>
    decodedImageCache.has(BUCKET_IMAGE_SRC)
  );
  const [pills, setPills] = useState<FloatingPill[]>([]);
  const [splashEvent, setSplashEvent] = useState<SplashEvent | null>(null);
  const [passImpactEvent, setPassImpactEvent] =
    useState<PassImpactEvent | null>(null);

  const tapImgRef = useRef<HTMLImageElement | null>(null);
  const bucketImgRef = useRef<HTMLImageElement | null>(null);
  const processedSectorRef = useRef<Set<number>>(new Set());
  const pendingQueueRef = useRef<
    Array<{ label: string; kind: 'pass' | 'reject' }>
  >([]);
  const sideToggleRef = useRef<-1 | 1>(-1);
  const pillSeqRef = useRef<number>(0);
  const timersRef = useRef<number[]>([]);

  const isStage2A =
    phase === 'idle' ||
    phase === 'loading_atlas' ||
    phase === 'building_channi';
  const isStage2B = phase === 'scanning';
  const isStage2CD = phase === 'exit_gate';
  const isPausedOrError = phase === 'paused' || phase === 'error';

  const showTap =
    revealStage === 'working' &&
    (isStage2A || isStage2B || (isPausedOrError && checkedCount < totalSectors));

  const showBucket = !isStage2A && revealStage !== 'revealed';

  // Wait until both tap & bucket images are decoded so water never pours into empty air
  const isWaterFlowing =
    revealStage === 'working' && isStage2B && tapLoaded && bucketLoaded;

  // Warm-decode bucket lazily in background during Stage 2A so it appears smoothly without pop-in
  useEffect(() => {
    preloadTapBucketAssets();
  }, []);

  // Handle cached images that are already complete on first paint
  useEffect(() => {
    const tapEl = tapImgRef.current;
    if (tapEl && tapEl.complete && tapEl.naturalWidth > 0) {
      decodedImageCache.add(TAP_IMAGE_SRC);
      setTapLoaded(true);
    }
    const bucketEl = bucketImgRef.current;
    if (bucketEl && bucketEl.complete && bucketEl.naturalWidth > 0) {
      decodedImageCache.add(BUCKET_IMAGE_SRC);
      setBucketLoaded(true);
    }
  }, [showTap, showBucket]);

  // Clear timers on unmount
  useEffect(() => {
    return () => {
      for (const t of timersRef.current) {
        window.clearTimeout(t);
      }
      timersRef.current = [];
    };
  }, []);

  const scheduleTimeout = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((item) => item !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
  };

  // Reset processed tracking when a fresh run starts
  useEffect(() => {
    if (sectorEvents.length === 0) {
      processedSectorRef.current.clear();
      pendingQueueRef.current = [];
      setPills([]);
    }
  }, [sectorEvents.length]);

  // Enqueue real sector results as they arrive from the 1-by-1 scan
  useEffect(() => {
    for (const ev of sectorEvents) {
      if (processedSectorRef.current.has(ev.sectorIndex)) continue;
      processedSectorRef.current.add(ev.sectorIndex);

      if (ev.status === 'passed') {
        const labels =
          ev.pondLabels.length > 0
            ? ev.pondLabels.slice(0, 2)
            : [ev.sectorTitle];
        for (const lbl of labels) {
          pendingQueueRef.current.push({
            label: formatShortCategory(lbl),
            kind: 'pass',
          });
        }
      } else {
        pendingQueueRef.current.push({
          label: formatShortCategory(ev.sectorTitle),
          kind: 'reject',
        });
      }
    }

    if (pendingQueueRef.current.length > 18) {
      pendingQueueRef.current = pendingQueueRef.current.slice(-18);
    }
  }, [sectorEvents]);

  const rejectedPool = useMemo(() => {
    const eliminated = sectorEvents
      .filter((e) => e.status === 'eliminated')
      .map((e) => formatShortCategory(e.sectorTitle));
    return eliminated.length > 0
      ? eliminated
      : ['Noise Check', 'Reach Mismatch', 'Off-Limit Scope'];
  }, [sectorEvents]);

  const rejectedPoolRef = useRef<string[]>(rejectedPool);
  rejectedPoolRef.current = rejectedPool;

  const activeTitleRef = useRef<string>(activeSectorTitle);
  activeTitleRef.current = activeSectorTitle;

  const sectorEventsRef = useRef<StageSectorEvent[]>(sectorEvents);
  sectorEventsRef.current = sectorEvents;

  // Steady organic pill emitter synchronized with the real water physics splashes & ripples
  useEffect(() => {
    if (revealStage !== 'working') return;
    if (!tapLoaded || !bucketLoaded) return;
    if (!isStage2B && !isStage2CD) return;

    const emitPill = () => {
      pillSeqRef.current += 1;
      const seq = pillSeqRef.current;
      const id = `pill-${seq}`;
      sideToggleRef.current = sideToggleRef.current === -1 ? 1 : -1;
      const side = sideToggleRef.current;
      const drift = ((seq % 5) - 2) * 5;

      if (isStage2CD) {
        const pool = rejectedPoolRef.current;
        const label = pool[seq % pool.length] ?? 'Filtered Out';
        const nextPill: FloatingPill = {
          id,
          label,
          kind: 'verify_eject',
          side,
          drift,
        };
        setPills((prev) => [...prev.slice(-7), nextPill]);
        setSplashEvent({ seq, side, origin: 'eject' });
        scheduleTimeout(() => {
          setPills((prev) => prev.filter((p) => p.id !== id));
        }, 1450);
        return;
      }

      let nextItem = pendingQueueRef.current.shift();

      if (!nextItem) {
        const activeTitle = activeTitleRef.current;
        if (activeTitle) {
          nextItem = {
            label: formatShortCategory(activeTitle),
            kind: seq % 3 === 0 ? 'reject' : 'pass',
          };
        } else if (sectorEventsRef.current.length > 0) {
          const sample =
            sectorEventsRef.current[seq % sectorEventsRef.current.length];
          nextItem = {
            label: formatShortCategory(
              sample.pondLabels[0] || sample.sectorTitle
            ),
            kind: sample.status === 'passed' ? 'pass' : 'reject',
          };
        }
      }

      if (!nextItem) return;

      const nextPill: FloatingPill = {
        id,
        label: nextItem.label,
        kind: nextItem.kind,
        side,
        drift,
      };
      setPills((prev) => [...prev.slice(-8), nextPill]);

      if (nextItem.kind === 'reject') {
        // Trigger physical side-spill water burst right as the pill deflects at the rim
        scheduleTimeout(() => {
          setSplashEvent({ seq, side, origin: 'rim' });
        }, 520);
      } else {
        // Trigger bucket impact ripple + splash crown right as the passing pill hits water
        scheduleTimeout(() => {
          setPassImpactEvent({ seq });
        }, 980);
      }

      scheduleTimeout(() => {
        setPills((prev) => prev.filter((p) => p.id !== id));
      }, 1550);
    };

    const initialTimer = window.setTimeout(emitPill, 280);
    const interval = window.setInterval(emitPill, isStage2CD ? 740 : 560);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(interval);
    };
  }, [isStage2B, isStage2CD, revealStage, tapLoaded, bucketLoaded]);

  if (revealStage === 'revealed') {
    return null;
  }

  return (
    <>
      <section
        aria-label="Step 2 filtering visual"
        className="relative w-full max-w-[680px] h-[420px] sm:h-[470px] bg-[#ffffff] overflow-hidden select-none"
      >
        {/* REAL-TIME 60FPS WATER PHYSICS CANVAS — refractive tapered stream, gravity splash crown, bucket meniscus ripples, and rejected side-spill droplets */}
        <WaterPhysicsCanvas
          flowing={isWaterFlowing}
          bucketActive={showBucket && bucketLoaded && revealStage === 'working'}
          isStage2CD={isStage2CD}
          splashEvent={splashEvent}
          passImpactEvent={passImpactEvent}
        />

        {/* WATER TAP — Lazy-loaded with smooth shimmering placeholder; Stage 2A centered gray + shimmer, Stage 2B spout aligned at x=50% (-23%), Stage 2C/2D fades out */}
        <AnimatePresence>
          {showTap && (
            <motion.div
              key="water-tap"
              initial={{
                opacity: 0,
                scale: 0.92,
                top: isStage2A ? '50%' : '38px',
                y: isStage2A ? '-50%' : '0%',
                x: isStage2A ? '-50%' : '-23%',
              }}
              animate={{
                opacity: 1,
                scale: isStage2A ? [1.05, 1.09, 1.05] : 1,
                top: isStage2A ? '50%' : '38px',
                y: isStage2A ? '-50%' : '0%',
                x: isStage2A ? '-50%' : '-23%',
              }}
              exit={{
                opacity: 0,
                y: '-24px',
                scale: 0.9,
                transition: { duration: 0.52, ease: [0.22, 1, 0.36, 1] },
              }}
              transition={{
                top: { duration: 0.72, ease: [0.22, 1, 0.36, 1] },
                x: { duration: 0.72, ease: [0.22, 1, 0.36, 1] },
                y: { duration: 0.72, ease: [0.22, 1, 0.36, 1] },
                opacity: { duration: 0.45 },
                scale: isStage2A
                  ? { duration: 2.2, repeat: Infinity, ease: 'easeInOut' }
                  : { duration: 0.55, ease: [0.22, 1, 0.36, 1] },
              }}
              className="absolute left-1/2 z-30 w-[92px] h-[92px] sm:w-[112px] sm:h-[112px] pointer-events-none"
            >
              {/* Soft shimmering placeholder while tap PNG decodes so start never feels broken */}
              {!tapLoaded && (
                <div
                  aria-hidden="true"
                  className="absolute inset-2 rounded-full bg-[#f0f0f2] mmb-tap-shimmer-overlay opacity-80"
                />
              )}

              <img
                ref={tapImgRef}
                src={TAP_IMAGE_SRC}
                alt="Filter tap"
                loading="lazy"
                decoding="async"
                draggable={false}
                onLoad={(e) => {
                  const img = e.currentTarget;
                  if (typeof img.decode === 'function') {
                    img
                      .decode()
                      .catch(() => {})
                      .finally(() => {
                        decodedImageCache.add(TAP_IMAGE_SRC);
                        setTapLoaded(true);
                      });
                  } else {
                    decodedImageCache.add(TAP_IMAGE_SRC);
                    setTapLoaded(true);
                  }
                }}
                className={`w-full h-full object-contain transition-[filter,opacity,transform] duration-500 ${
                  !tapLoaded
                    ? 'opacity-0 scale-95'
                    : isStage2A
                      ? 'grayscale opacity-70 contrast-95 brightness-105 scale-100'
                      : 'grayscale-0 opacity-100 scale-100'
                }`}
              />

              {/* Silhouette-locked shimmer sweep while Stage 2A is building the tap */}
              {isStage2A && tapLoaded && (
                <div
                  aria-hidden="true"
                  className="absolute inset-0 mmb-tap-shimmer-overlay pointer-events-none"
                  style={{
                    WebkitMaskImage: `url(${TAP_IMAGE_SRC})`,
                    maskImage: `url(${TAP_IMAGE_SRC})`,
                    WebkitMaskSize: 'contain',
                    maskSize: 'contain',
                    WebkitMaskRepeat: 'no-repeat',
                    maskRepeat: 'no-repeat',
                    WebkitMaskPosition: 'center',
                    maskPosition: 'center',
                  }}
                />
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* LIVE MINI CATEGORY PILLS — passing categories flow straight into bucket; filtered-out categories throw left & right downward outside bucket */}
        <div
          aria-hidden="true"
          className="absolute inset-0 z-30 pointer-events-none overflow-hidden"
        >
          {pills.map((pill) => {
            if (pill.kind === 'pass') {
              return (
                <motion.div
                  key={pill.id}
                  initial={{
                    x: '-50%',
                    y: 0,
                    scale: 0.68,
                    opacity: 0,
                  }}
                  animate={{
                    x: [
                      '-50%',
                      `calc(-50% + ${pill.drift}px)`,
                      `calc(-50% + ${Math.round(pill.drift * 0.4)}px)`,
                      '-50%',
                    ],
                    y: [0, 48, 108, 138],
                    scale: [0.68, 0.98, 0.92, 0.44],
                    opacity: [0, 1, 1, 0],
                  }}
                  transition={{
                    duration: 1.32,
                    ease: [0.22, 0.72, 0.35, 1],
                    times: [0, 0.36, 0.8, 1],
                  }}
                  className="absolute left-1/2 top-[102px] sm:top-[118px] px-2.5 py-0.5 rounded-full bg-[#edf6ff]/95 border border-[#b3d7ff] text-[#0055b3] text-[10px] sm:text-[11px] font-medium leading-tight whitespace-nowrap"
                >
                  {pill.label}
                </motion.div>
              );
            }

            if (pill.kind === 'reject') {
              const outX = pill.side * 176;
              const midX = pill.side * 96;
              return (
                <motion.div
                  key={pill.id}
                  initial={{
                    x: '-50%',
                    y: 0,
                    scale: 0.68,
                    rotate: 0,
                    opacity: 0,
                  }}
                  animate={{
                    x: [
                      '-50%',
                      '-50%',
                      `calc(-50% + ${midX}px)`,
                      `calc(-50% + ${outX}px)`,
                    ],
                    y: [0, 74, 118, 248],
                    scale: [0.68, 0.96, 0.92, 0.76],
                    rotate: [0, 0, pill.side * 12, pill.side * 24],
                    opacity: [0, 1, 0.92, 0],
                  }}
                  transition={{
                    duration: 1.5,
                    ease: [0.22, 0.65, 0.36, 1],
                    times: [0, 0.38, 0.64, 1],
                  }}
                  className="absolute left-1/2 top-[102px] sm:top-[118px] flex items-center gap-1"
                >
                  <span className="px-2.5 py-0.5 rounded-full bg-[#f5f5f7]/95 border border-[#dcdce0] text-[#7a7a7a] text-[10px] sm:text-[11px] leading-tight whitespace-nowrap">
                    {pill.label}
                  </span>
                </motion.div>
              );
            }

            // Stage 2C & 2D: bucket checking — filtered-out items arc out left & right downward outside the big bucket
            const ejectMidX = pill.side * 116;
            const ejectEndX = pill.side * 194;
            return (
              <motion.div
                key={pill.id}
                initial={{
                  x: '-50%',
                  y: 0,
                  scale: 0.72,
                  rotate: 0,
                  opacity: 0,
                }}
                animate={{
                  x: [
                    '-50%',
                    `calc(-50% + ${ejectMidX}px)`,
                    `calc(-50% + ${ejectEndX}px)`,
                  ],
                  y: [0, -28, 152],
                  scale: [0.72, 0.98, 0.76],
                  rotate: [0, pill.side * 10, pill.side * 24],
                  opacity: [0, 1, 0],
                }}
                transition={{
                  duration: 1.38,
                  ease: [0.22, 0.65, 0.36, 1],
                  times: [0, 0.34, 1],
                }}
                className="absolute left-1/2 top-[160px] sm:top-[180px] flex items-center gap-1"
              >
                <span className="px-2.5 py-0.5 rounded-full bg-[#f5f5f7]/95 border border-[#dcdce0] text-[#7a7a7a] text-[10px] sm:text-[11px] leading-tight whitespace-nowrap">
                  {pill.label}
                </span>
              </motion.div>
            );
          })}
        </div>

        {/* BIGGER WHITE PLASTIC BUCKET (transparent PNG, lazy-loaded with clean fade-in & silhouette shimmer) */}
        <AnimatePresence>
          {showBucket && revealStage === 'working' && (
            <motion.div
              key="white-bucket"
              initial={{ opacity: 0, y: 28, scale: 0.88 }}
              animate={{
                opacity: 1,
                y: isStage2CD ? -42 : 0,
                scale: isStage2CD ? 1.07 : 1,
              }}
              exit={{ opacity: 0, transition: { duration: 0.15 } }}
              transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
              className="absolute left-1/2 -translate-x-1/2 bottom-[14px] sm:bottom-[16px] z-20 w-[262px] h-[262px] sm:w-[306px] sm:h-[306px] pointer-events-none flex flex-col items-center justify-center"
            >
              {/* Soft placeholder silhouette while bucket PNG decodes */}
              {!bucketLoaded && (
                <div
                  aria-hidden="true"
                  className="absolute inset-x-10 inset-y-12 rounded-[26px] bg-[#f2f2f5] mmb-tap-shimmer-overlay opacity-75"
                />
              )}

              {/* Transparent white bucket PNG with silhouette-locked active shimmer */}
              <div className="relative w-full h-full">
                <img
                  ref={bucketImgRef}
                  src={BUCKET_IMAGE_SRC}
                  alt="Collecting bucket"
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                  onLoad={(e) => {
                    const img = e.currentTarget;
                    if (typeof img.decode === 'function') {
                      img
                        .decode()
                        .catch(() => {})
                        .finally(() => {
                          decodedImageCache.add(BUCKET_IMAGE_SRC);
                          setBucketLoaded(true);
                        });
                    } else {
                      decodedImageCache.add(BUCKET_IMAGE_SRC);
                      setBucketLoaded(true);
                    }
                  }}
                  className={`w-full h-full object-contain transition-[opacity,transform] duration-500 ${
                    !bucketLoaded
                      ? 'opacity-0 scale-95'
                      : isStage2B || isStage2CD
                        ? 'opacity-100 scale-100 mmb-bucket-shimmer'
                        : 'opacity-100 scale-100'
                  }`}
                />
                {bucketLoaded && (isStage2B || isStage2CD) && (
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 mmb-tap-shimmer-overlay opacity-55 pointer-events-none"
                    style={{
                      WebkitMaskImage: `url(${BUCKET_IMAGE_SRC})`,
                      maskImage: `url(${BUCKET_IMAGE_SRC})`,
                      WebkitMaskSize: 'contain',
                      maskSize: 'contain',
                      WebkitMaskRepeat: 'no-repeat',
                      maskRepeat: 'no-repeat',
                      WebkitMaskPosition: 'center',
                      maskPosition: 'center',
                    }}
                  />
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* COMPLETION CINEMATIC — White bucket zooms in to full screen and fades to reveal the Playable Arenas Sheet */}
      <AnimatePresence>
        {revealStage === 'zooming' && (
          <motion.div
            key="bucket-zoom-reveal"
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 pointer-events-none flex items-center justify-center overflow-hidden"
          >
            {/* Soft clean white veil that clears right into the revealed sheet */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: [0, 0.94, 0] }}
              transition={{
                duration: 0.92,
                times: [0, 0.55, 1],
                ease: [0.22, 1, 0.36, 1],
              }}
              className="absolute inset-0 bg-[#ffffff]"
            />

            {/* Full-screen zooming and fading transparent bucket */}
            <motion.img
              src={BUCKET_IMAGE_SRC}
              alt=""
              loading="lazy"
              decoding="async"
              draggable={false}
              initial={{ scale: 1.05, opacity: 1 }}
              animate={{ scale: 6.4, opacity: [1, 1, 0] }}
              transition={{
                duration: 0.9,
                times: [0, 0.45, 1],
                ease: [0.22, 1, 0.36, 1],
              }}
              className="relative w-[290px] sm:w-[340px] h-auto object-contain"
            />
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
