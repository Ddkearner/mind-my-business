import { useEffect, useRef } from 'react';

export interface SplashEvent {
  seq: number;
  side: -1 | 1;
  origin: 'rim' | 'eject';
}

export interface PassImpactEvent {
  seq: number;
}

interface WaterPhysicsCanvasProps {
  flowing: boolean;
  bucketActive: boolean;
  isStage2CD: boolean;
  fillRatio: number;
  flowRate: number;
  flowPulseSeq: number;
  splashEvent: SplashEvent | null;
  passImpactEvent: PassImpactEvent | null;
}

interface Droplet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  maxLife: number;
  kind: 'crown' | 'spill' | 'drip';
}

interface Ripple {
  x: number;
  y: number;
  progress: number;
  speed: number;
  maxRx: number;
  maxRy: number;
  strength: number;
}

interface BubbleStreak {
  t: number;
  speed: number;
  offset: number;
  len: number;
  alpha: number;
}

interface FlowPulse {
  t: number;
  strength: number;
}

export function WaterPhysicsCanvas({
  flowing,
  bucketActive,
  isStage2CD,
  fillRatio,
  flowRate,
  flowPulseSeq,
  splashEvent,
  passImpactEvent,
}: WaterPhysicsCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const flowingRef = useRef(flowing);
  flowingRef.current = flowing;

  const bucketActiveRef = useRef(bucketActive);
  bucketActiveRef.current = bucketActive;

  const isStage2CDRef = useRef(isStage2CD);
  isStage2CDRef.current = isStage2CD;

  const fillRatioRef = useRef(fillRatio);
  fillRatioRef.current = Math.max(0, Math.min(1, fillRatio));

  const flowRateRef = useRef(flowRate);
  flowRateRef.current = Math.max(0.12, Math.min(1, flowRate));

  const dropletsRef = useRef<Droplet[]>([]);
  const ripplesRef = useRef<Ripple[]>([]);
  const pulsesRef = useRef<FlowPulse[]>([]);
  const lastSplashSeqRef = useRef<number>(0);
  const lastPassSeqRef = useRef<number>(0);
  const lastPulseSeqRef = useRef<number>(0);

  // Send a subtle physical pressure surge down the tap stream whenever a sector completes
  useEffect(() => {
    if (flowPulseSeq === 0 || flowPulseSeq === lastPulseSeqRef.current) return;
    lastPulseSeqRef.current = flowPulseSeq;
    if (!flowingRef.current) return;
    pulsesRef.current.push({
      t: 0,
      strength: 0.45 + flowRateRef.current * 0.55,
    });
    if (pulsesRef.current.length > 6) {
      pulsesRef.current = pulsesRef.current.slice(-6);
    }
  }, [flowPulseSeq]);

  // Trigger light, clear gravity side-splash water droplets when a rejected pill deflects left/right
  useEffect(() => {
    if (!splashEvent || splashEvent.seq === lastSplashSeqRef.current) return;
    lastSplashSeqRef.current = splashEvent.seq;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const width = canvas.clientWidth;
    const isDesktop = width >= 640;
    const cx = width / 2;
    const originY =
      splashEvent.origin === 'eject'
        ? isDesktop
          ? 164
          : 158
        : isDesktop
          ? 184
          : 178;

    const flowFactor = 0.6 + flowRateRef.current * 0.5;
    const count = Math.round(
      (splashEvent.origin === 'eject' ? 10 : 8) * flowFactor
    );
    for (let i = 0; i < count; i += 1) {
      const spread = Math.random();
      const speedX =
        (splashEvent.origin === 'eject'
          ? 105 + spread * 145
          : 85 + spread * 130) * flowFactor;
      const speedY =
        splashEvent.origin === 'eject'
          ? -(95 + Math.random() * 130)
          : -(30 + Math.random() * 95);

      dropletsRef.current.push({
        x: cx + splashEvent.side * (8 + Math.random() * 12),
        y: originY + (Math.random() - 0.5) * 8,
        vx: splashEvent.side * speedX,
        vy: speedY,
        r: 1.2 + Math.random() * 2.0,
        life: 0,
        maxLife: 0.62 + Math.random() * 0.4,
        kind: 'spill',
      });
    }

    if (bucketActiveRef.current && fillRatioRef.current > 0.45) {
      const rippleStrength = 0.22 + fillRatioRef.current * 0.35;
      ripplesRef.current.push({
        x: cx + splashEvent.side * 14,
        y: isDesktop
          ? isStage2CDRef.current
            ? 164
            : 198
          : isStage2CDRef.current
            ? 160
            : 192,
        progress: 0,
        speed: 1.2,
        maxRx: isDesktop ? 76 : 62,
        maxRy: isDesktop ? 13 : 11,
        strength: rippleStrength,
      });
    }
  }, [splashEvent]);

  // Trigger subtle clear splash crown + concentric ripple when a passing pill drops into the bucket
  useEffect(() => {
    if (!passImpactEvent || passImpactEvent.seq === lastPassSeqRef.current) {
      return;
    }
    lastPassSeqRef.current = passImpactEvent.seq;

    const canvas = canvasRef.current;
    if (!canvas || !bucketActiveRef.current) return;
    const currentFill = fillRatioRef.current;
    if (currentFill <= 0.005) return;

    const width = canvas.clientWidth;
    const isDesktop = width >= 640;
    const cx = width / 2;
    const rimY = isDesktop ? 198 : 192;
    const splashScale = Math.max(0.2, Math.min(1, (currentFill - 0.12) / 0.7));
    const speedScale = 0.55 + flowRateRef.current * 0.55;

    if (currentFill > 0.48) {
      ripplesRef.current.push({
        x: cx + (Math.random() - 0.5) * 8,
        y: rimY,
        progress: 0,
        speed: 1.05,
        maxRx: isDesktop ? 82 : 68,
        maxRy: isDesktop ? 15 : 12,
        strength: (0.3 + splashScale * 0.42) * speedScale,
      });
    }

    const count = Math.max(2, Math.round(5 * splashScale * speedScale));
    for (let i = 0; i < count; i += 1) {
      const angle = -Math.PI * (0.2 + Math.random() * 0.6);
      const speed =
        (58 + Math.random() * 88) * (0.5 + splashScale * 0.45) * speedScale;
      dropletsRef.current.push({
        x: cx + (Math.random() - 0.5) * 10,
        y: rimY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        r: 1.0 + Math.random() * 1.45,
        life: 0,
        maxLife: 0.36 + Math.random() * 0.24,
        kind: 'crown',
      });
    }
  }, [passImpactEvent]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = canvas.clientWidth || 640;
    let height = canvas.clientHeight || 470;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = canvas.clientWidth || 640;
      height = canvas.clientHeight || 470;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    };
    resize();

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    // Physical water column state (head & tail fall under gravity)
    let streamActive = false;
    let streamHeadY = width >= 640 ? 83 : 69;
    let streamTailY = width >= 640 ? 83 : 69;
    let headVy = 120;
    let tailVy = 0;
    let prevFlowing = false;
    let lingeringDripsLeft = 0;
    let dripCooldown = 0;

    // Animated water surface level & real-time tap pressure interpolation
    let currentRimY = width >= 640 ? 198 : 192;
    let displayFill = fillRatioRef.current;
    let displayFlow = flowRateRef.current;
    let surfaceEnergy = 0;
    let crownSpawnAcc = 0;
    let rippleSpawnAcc = 0;
    let time = 0;
    let flowPhase = 0;
    let lastTs = performance.now();

    const streaks: BubbleStreak[] = Array.from({ length: 11 }, (_, idx) => ({
      t: idx / 11,
      speed: 1.9 + (idx % 4) * 0.5,
      offset: ((idx % 5) - 2) * 0.24,
      len: 0.08 + (idx % 3) * 0.045,
      alpha: 0.5 + (idx % 3) * 0.16,
    }));

    let rafId = 0;

    // Crystal-clear glass droplet (mostly white refraction + whisper of cool sky-blue rim)
    const drawDroplet = (d: Droplet) => {
      const lifeRatio = d.life / d.maxLife;
      const bottomFade = Math.max(0, Math.min(1, (height - 14 - d.y) / 48));
      const alpha =
        Math.max(0, Math.sin(Math.min(1, lifeRatio) * Math.PI)) *
        0.85 *
        bottomFade;
      if (alpha <= 0.01) return;

      const speed = Math.hypot(d.vx, d.vy);
      const angle = Math.atan2(d.vy, d.vx);
      const stretch = Math.min(2.3, 1 + speed / 270);

      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(angle);

      ctx.beginPath();
      ctx.ellipse(0, 0, d.r * stretch, d.r * 0.82, 0, 0, Math.PI * 2);
      const grad = ctx.createRadialGradient(
        -d.r * 0.22,
        -d.r * 0.22,
        d.r * 0.1,
        0,
        0,
        d.r * stretch
      );
      grad.addColorStop(0, `rgba(255, 255, 255, ${alpha * 0.96})`);
      grad.addColorStop(0.55, `rgba(182, 226, 255, ${alpha * 0.44})`);
      grad.addColorStop(1, `rgba(96, 178, 240, ${alpha * 0.34})`);
      ctx.fillStyle = grad;
      ctx.fill();

      // Subtle cool refraction rim
      ctx.strokeStyle = `rgba(116, 190, 244, ${alpha * 0.42})`;
      ctx.lineWidth = 0.65;
      ctx.stroke();

      // Tiny crisp specular catchlight
      ctx.beginPath();
      ctx.arc(
        -d.r * 0.25,
        -d.r * 0.22,
        Math.max(0.55, d.r * 0.32),
        0,
        Math.PI * 2
      );
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.98})`;
      ctx.fill();

      ctx.restore();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.035, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      time += dt;

      const isDesktop = width >= 640;
      const cx = width / 2;
      const spoutY = isDesktop ? 83 : 69;
      const targetRimY = isStage2CDRef.current
        ? isDesktop
          ? 164
          : 160
        : isDesktop
          ? 198
          : 192;
      const rimRx = isStage2CDRef.current
        ? isDesktop
          ? 86
          : 72
        : isDesktop
          ? 80
          : 67;
      const rimRy = isStage2CDRef.current
        ? isDesktop
          ? 14
          : 12
        : isDesktop
          ? 13
          : 11;

      // Smoothly track bucket vertical shift, real-time fill progress (0 -> 1), and live tap pressure (0.12 -> 1)
      currentRimY += (targetRimY - currentRimY) * Math.min(1, dt * 8);
      displayFill += (fillRatioRef.current - displayFill) * Math.min(1, dt * 4.5);
      if (fillRatioRef.current <= 0.001 && displayFill < 0.004) {
        displayFill = 0;
      }

      const targetFlow = flowingRef.current ? flowRateRef.current : 0.15;
      displayFlow += (targetFlow - displayFlow) * Math.min(1, dt * 3.6);
      // Integrated phase advances proportionally to actual tap water velocity!
      const flowSpeedMult = 0.42 + displayFlow * 1.15;
      flowPhase += dt * flowSpeedMult;

      // Advance traveling pressure pulses down the stream under gravity
      const nextPulses: FlowPulse[] = [];
      for (const p of pulsesRef.current) {
        p.t += dt * (2.1 + displayFlow * 1.4) * (0.75 + p.t * 0.9);
        if (p.t < 1.25) {
          nextPulses.push(p);
        }
      }
      pulsesRef.current = nextPulses;

      // Top-rim water visibility: 0 when bucket is empty/low, rises softly as water reaches the top mouth
      const rimWaterPresence = Math.max(
        0,
        Math.min(1, (displayFill - 0.68) / 0.32)
      );
      const splashVisibility = Math.max(
        0,
        Math.min(1, (displayFill - 0.28) / 0.65)
      );

      const isFlowing = flowingRef.current;
      const isBucketVisible = bucketActiveRef.current;
      const streamTargetY = currentRimY - (1 - rimWaterPresence) * 2;

      // Detect tap opening / closing transitions for physical head & tail fall
      if (isFlowing && !prevFlowing) {
        streamActive = true;
        streamHeadY = spoutY;
        streamTailY = spoutY;
        headVy = 95 + displayFlow * 130;
        tailVy = 0;
        lingeringDripsLeft = 0;
      } else if (!isFlowing && prevFlowing) {
        tailVy = 85 + displayFlow * 60;
        lingeringDripsLeft = 3;
        dripCooldown = 0.24;
      }
      prevFlowing = isFlowing;

      const gravity = 1850;
      let streamHittingSurface = false;

      if (isFlowing) {
        streamActive = true;
        streamTailY = spoutY;
        if (streamHeadY < streamTargetY) {
          headVy += gravity * dt;
          streamHeadY = Math.min(streamTargetY, streamHeadY + headVy * dt);
          if (streamHeadY >= streamTargetY && splashVisibility > 0.18) {
            const initialDrops = Math.round(
              6 * splashVisibility * (0.5 + displayFlow * 0.5)
            );
            for (let i = 0; i < initialDrops; i += 1) {
              const angle = -Math.PI * (0.16 + Math.random() * 0.68);
              const speed =
                (70 + Math.random() * 95) *
                (0.45 + splashVisibility * 0.55) *
                (0.6 + displayFlow * 0.45);
              dropletsRef.current.push({
                x: cx + (Math.random() - 0.5) * 8,
                y: currentRimY,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                r: 1.05 + Math.random() * 1.45,
                life: 0,
                maxLife: 0.4 + Math.random() * 0.22,
                kind: 'crown',
              });
            }
          }
        } else {
          streamHeadY = streamTargetY;
          streamHittingSurface = true;
        }
      } else if (streamActive) {
        tailVy += gravity * dt;
        streamTailY += tailVy * dt;
        if (streamHeadY < streamTargetY) {
          headVy += gravity * dt;
          streamHeadY = Math.min(streamTargetY, streamHeadY + headVy * dt);
        }
        if (streamTailY >= streamTargetY) {
          streamActive = false;
        } else if (streamHeadY >= streamTargetY) {
          streamHittingSurface = true;
        }
      }

      // Lingering gravity drips right after tap shuts off
      if (!isFlowing && lingeringDripsLeft > 0) {
        dripCooldown -= dt;
        if (dripCooldown <= 0) {
          lingeringDripsLeft -= 1;
          dripCooldown = 0.28 + Math.random() * 0.24;
          dropletsRef.current.push({
            x: cx + (Math.random() - 0.5) * 1.5,
            y: spoutY + 2,
            vx: (Math.random() - 0.5) * 6,
            vy: 30,
            r: 2.0 + Math.random() * 0.7,
            life: 0,
            maxLife: 0.75,
            kind: 'drip',
          });
        }
      }

      // Surface energy smoothly follows real tap pressure + impact
      const targetEnergy = streamHittingSurface
        ? 0.35 + displayFlow * 0.65
        : isStage2CDRef.current
          ? 0.2
          : 0.05;
      surfaceEnergy += (targetEnergy - surfaceEnergy) * Math.min(1, dt * 4.5);

      // Continuous delicate micro-crown droplets & ripples scale with BOTH fill height and real tap speed
      if (streamHittingSurface && isBucketVisible && !prefersReducedMotion) {
        if (splashVisibility > 0.08 && displayFlow > 0.26) {
          const spawnInterval =
            0.055 + (1 - splashVisibility) * 0.09 + (1 - displayFlow) * 0.08;
          crownSpawnAcc += dt;
          while (crownSpawnAcc >= spawnInterval) {
            crownSpawnAcc -= spawnInterval;
            const angle = -Math.PI * (0.18 + Math.random() * 0.64);
            const speed =
              (52 + Math.random() * 98) *
              (0.45 + splashVisibility * 0.55) *
              (0.55 + displayFlow * 0.5);
            dropletsRef.current.push({
              x: cx + (Math.random() - 0.5) * 8,
              y: currentRimY,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed,
              r: 0.9 + Math.random() * 1.35,
              life: 0,
              maxLife: 0.3 + Math.random() * 0.24,
              kind: 'crown',
            });
          }
        }

        if (rimWaterPresence > 0.06) {
          const rippleInterval = 0.32 + (1 - displayFlow) * 0.28;
          rippleSpawnAcc += dt;
          while (rippleSpawnAcc >= rippleInterval) {
            rippleSpawnAcc -= rippleInterval;
            ripplesRef.current.push({
              x: cx + (Math.random() - 0.5) * 6,
              y: currentRimY + (Math.random() - 0.5) * 1.8,
              progress: 0,
              speed: 0.78 + displayFlow * 0.42,
              maxRx: rimRx * (0.72 + Math.random() * 0.2),
              maxRy: rimRy * (0.72 + Math.random() * 0.2),
              strength:
                (0.32 + displayFlow * 0.32) * rimWaterPresence,
            });
          }
        }
      }

      // Step droplet physics (Euler gravity + air drag)
      const nextDroplets: Droplet[] = [];
      for (const d of dropletsRef.current) {
        d.life += dt;
        if (d.life >= d.maxLife) continue;
        const dropGravity = d.kind === 'drip' ? 1650 : 1180;
        d.vy += dropGravity * dt;
        d.vx *= 0.992;
        d.x += d.vx * dt;
        d.y += d.vy * dt;

        if (d.kind === 'drip' && isBucketVisible && d.y >= currentRimY) {
          if (rimWaterPresence > 0.15) {
            ripplesRef.current.push({
              x: d.x,
              y: currentRimY,
              progress: 0,
              speed: 0.95,
              maxRx: rimRx * 0.58,
              maxRy: rimRy * 0.58,
              strength: 0.5 * rimWaterPresence,
            });
          }
          continue;
        }

        if (d.kind === 'crown' && d.vy > 0 && d.y > currentRimY + 6) {
          continue;
        }

        if (d.y > height + 16) continue;
        nextDroplets.push(d);
      }
      dropletsRef.current = nextDroplets.slice(-80);

      // Step elliptical ripples
      const nextRipples: Ripple[] = [];
      for (const rip of ripplesRef.current) {
        rip.progress += dt * rip.speed;
        if (rip.progress < 1) {
          nextRipples.push(rip);
        }
      }
      ripplesRef.current = nextRipples.slice(-16);

      // ---------------- RENDER ----------------
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.save();
      ctx.scale(dpr, dpr);

      // 1. Feather-light crystal water surface & optical ripples inside top bucket rim (only when water rises near top)
      if (
        isBucketVisible &&
        (rimWaterPresence > 0.01 || ripplesRef.current.length > 0)
      ) {
        ctx.save();
        if (rimWaterPresence > 0.01) {
          const poolGrad = ctx.createRadialGradient(
            cx,
            currentRimY - 2,
            4,
            cx,
            currentRimY,
            rimRx
          );
          poolGrad.addColorStop(
            0,
            `rgba(182, 228, 255, ${(0.18 + surfaceEnergy * 0.12) * rimWaterPresence})`
          );
          poolGrad.addColorStop(
            0.58,
            `rgba(126, 200, 250, ${(0.11 + surfaceEnergy * 0.07) * rimWaterPresence})`
          );
          poolGrad.addColorStop(1, 'rgba(126, 200, 250, 0)');

          ctx.beginPath();
          ctx.ellipse(cx, currentRimY, rimRx, rimRy, 0, 0, Math.PI * 2);
          ctx.fillStyle = poolGrad;
          ctx.fill();

          // Delicate white caustic light glints across the clear water surface
          const glintAlpha = (0.28 + surfaceEnergy * 0.42) * rimWaterPresence;
          ctx.strokeStyle = `rgba(255, 255, 255, ${glintAlpha})`;
          ctx.lineWidth = 1.25;
          for (let w = -1; w <= 1; w += 1) {
            const wy = currentRimY + w * 3.2;
            const waveShift = Math.sin(flowPhase * 4.4 + w * 1.7) * 8;
            const halfSpan = rimRx * (0.46 - Math.abs(w) * 0.14);
            ctx.beginPath();
            ctx.moveTo(cx - halfSpan + waveShift, wy);
            ctx.quadraticCurveTo(
              cx + waveShift,
              wy - 1.5 * Math.sin(flowPhase * 6 + w),
              cx + halfSpan + waveShift,
              wy
            );
            ctx.stroke();
          }
        }

        // Expanding light optical ripples
        for (const rip of ripplesRef.current) {
          const ease = 1 - Math.pow(1 - rip.progress, 2);
          const alpha = (1 - rip.progress) * rip.strength * 0.48;
          const rx = 7 + ease * (rip.maxRx - 7);
          const ry = 2.2 + ease * (rip.maxRy - 2.2);

          ctx.beginPath();
          ctx.ellipse(rip.x, rip.y, rx, ry, 0, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(104, 186, 245, ${alpha})`;
          ctx.lineWidth = 1.15 * (1 - rip.progress * 0.4);
          ctx.stroke();

          ctx.beginPath();
          ctx.ellipse(
            rip.x,
            rip.y - 0.7,
            rx * 0.95,
            ry * 0.9,
            0,
            0,
            Math.PI * 2
          );
          ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 1.25})`;
          ctx.lineWidth = 0.85;
          ctx.stroke();
        }
        ctx.restore();
      }

      // 2. Crystal-Clear Velocity-Driven Bernoulli Water Stream (spout -> open bucket mouth)
      if (streamActive && streamHeadY > streamTailY + 2) {
        const y0 = streamTailY;
        const y1 = streamHeadY;
        const totalSpan = Math.max(1, streamTargetY - spoutY);
        const segments = 38;

        // Real-time stream thickness adapts smoothly to actual progress speed:
        // slow trickle -> slender glassy stream; fast progress -> fuller lively stream
        const baseNozzleHalfW =
          (isDesktop ? 3.0 : 2.6) + displayFlow * (isDesktop ? 4.4 : 3.9);
        const turbulence = 0.35 + displayFlow * 0.75;

        const leftPts: Array<{ x: number; y: number }> = [];
        const rightPts: Array<{ x: number; y: number }> = [];

        for (let i = 0; i <= segments; i += 1) {
          const f = i / segments;
          const y = y0 + (y1 - y0) * f;
          const tGlobal = Math.max(0, Math.min(1, (y - spoutY) / totalSpan));

          // Bernoulli gravity narrowing (stronger thinning at low flow, real tap physics)
          const gravityNarrowPow = 0.34 + (1 - displayFlow) * 0.14;
          let halfW =
            baseNozzleHalfW /
            Math.pow(1 + (2.1 + (1 - displayFlow) * 1.1) * tGlobal, gravityNarrowPow);

          // Traveling real-time pressure pulses whenever a sector completes
          for (const p of pulsesRef.current) {
            const dist = Math.abs(tGlobal - p.t);
            if (dist < 0.22) {
              const bell = Math.cos((dist / 0.22) * (Math.PI / 2));
              halfW += bell * bell * 1.65 * p.strength;
            }
          }

          // Subtle Rayleigh-Plateau organic glass beading when flow is thin & calm
          if (displayFlow < 0.42) {
            const beadAmp = (0.42 - displayFlow) * 0.9 * tGlobal;
            halfW += Math.sin(tGlobal * 22 - flowPhase * 13) * beadAmp;
          }

          // Subtle splash flare at impact only when rising water approaches the top rim
          if (streamHittingSurface && tGlobal > 0.88 && rimWaterPresence > 0.05) {
            const impactF = (tGlobal - 0.88) / 0.12;
            halfW +=
              impactF *
              impactF *
              (2.8 + displayFlow * 2.2) *
              rimWaterPresence;
          }

          // Clean surface-tension taper at detached falling tips
          if (!isFlowing && f < 0.14) {
            halfW *= 0.32 + (f / 0.14) * 0.68;
          }
          if (streamHeadY < streamTargetY && f > 0.85) {
            halfW *= Math.max(0.24, 1 - ((f - 0.85) / 0.15) * 0.74);
          }

          // Organic capillary surface waves moving at actual flow velocity
          const sway =
            Math.sin(tGlobal * 7 - flowPhase * 9.5) * 0.85 * turbulence * tGlobal;
          const rippleL =
            (Math.sin(tGlobal * 17 - flowPhase * 15.5) * 0.65 +
              Math.sin(tGlobal * 30 - flowPhase * 21) * 0.28) *
            turbulence;
          const rippleR =
            (Math.sin(tGlobal * 16 - flowPhase * 14.8 + 1.4) * 0.65 +
              Math.sin(tGlobal * 28 - flowPhase * 20.2 + 0.8) * 0.28) *
            turbulence;

          leftPts.push({ x: cx + sway - halfW + rippleL, y });
          rightPts.push({ x: cx + sway + halfW + rippleR, y });
        }

        const traceStreamPath = () => {
          ctx.beginPath();
          ctx.moveTo(leftPts[0].x, leftPts[0].y);
          for (let i = 1; i < leftPts.length; i += 1) {
            ctx.lineTo(leftPts[i].x, leftPts[i].y);
          }
          for (let i = rightPts.length - 1; i >= 0; i -= 1) {
            ctx.lineTo(rightPts[i].x, rightPts[i].y);
          }
          ctx.closePath();
        };

        // Pass A: Whisper-light outer glass refraction aura (subtle, airy, never heavy blue)
        ctx.save();
        traceStreamPath();
        ctx.shadowColor = 'rgba(130, 202, 255, 0.18)';
        ctx.shadowBlur = 7;
        ctx.fillStyle = 'rgba(182, 228, 255, 0.14)';
        ctx.fill();
        ctx.restore();

        // Pass B: Crystal-clear transparent water column with optical Fresnel glass edges
        ctx.save();
        traceStreamPath();
        const gradSpan = Math.max(5, baseNozzleHalfW * 1.25);
        const bodyGrad = ctx.createLinearGradient(
          cx - gradSpan,
          0,
          cx + gradSpan,
          0
        );
        bodyGrad.addColorStop(0, 'rgba(92, 178, 242, 0.34)');
        bodyGrad.addColorStop(0.22, 'rgba(194, 232, 255, 0.36)');
        bodyGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0.90)');
        bodyGrad.addColorStop(0.68, 'rgba(176, 224, 255, 0.34)');
        bodyGrad.addColorStop(1, 'rgba(84, 170, 236, 0.30)');
        ctx.fillStyle = bodyGrad;
        ctx.fill();

        // Pass C: Clip inside stream and render velocity-synced specular caustic threads
        ctx.clip();
        for (const s of streaks) {
          s.t += dt * s.speed * flowSpeedMult * (0.65 + s.t * 1.05);
          if (s.t > 1.2) s.t -= 1.3;

          const sy0 = spoutY + s.t * totalSpan;
          const sy1 = sy0 + s.len * totalSpan * (0.85 + s.t * 0.75);
          const sx =
            cx +
            s.offset * baseNozzleHalfW * 1.1 +
            Math.sin(s.t * 8.5 - flowPhase * 10.5) * 0.9 * turbulence;

          const streakGrad = ctx.createLinearGradient(sx, sy0, sx, sy1);
          streakGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
          streakGrad.addColorStop(0.5, `rgba(255, 255, 255, ${s.alpha})`);
          streakGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');

          ctx.strokeStyle = streakGrad;
          ctx.lineWidth = 1.15 + displayFlow * 0.55;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(sx, sy0);
          ctx.lineTo(sx, sy1);
          ctx.stroke();
        }
        ctx.restore();

        // Pass D: Crisp thin glass edge refraction lines (left white catchlight + delicate cool rim)
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(leftPts[0].x + 0.9, leftPts[0].y);
        for (let i = 1; i < leftPts.length; i += 1) {
          ctx.lineTo(leftPts[i].x + 0.9, leftPts[i].y);
        }
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.lineWidth = 1.05;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(rightPts[0].x - 0.6, rightPts[0].y);
        for (let i = 1; i < rightPts.length; i += 1) {
          ctx.lineTo(rightPts[i].x - 0.6, rightPts[i].y);
        }
        ctx.strokeStyle = 'rgba(110, 188, 245, 0.32)';
        ctx.lineWidth = 0.85;
        ctx.stroke();

        // Soft white aerated foam kiss where stream meets the raised top water surface
        if (streamHittingSurface && isBucketVisible && rimWaterPresence > 0.06) {
          const foamW =
            (6.5 + displayFlow * 4.5 + Math.sin(flowPhase * 18) * 1.6) *
            (0.65 + rimWaterPresence * 0.4);
          const foamGrad = ctx.createRadialGradient(
            cx,
            currentRimY,
            1,
            cx,
            currentRimY,
            foamW
          );
          foamGrad.addColorStop(
            0,
            `rgba(255, 255, 255, ${0.95 * rimWaterPresence})`
          );
          foamGrad.addColorStop(
            0.55,
            `rgba(206, 238, 255, ${0.52 * rimWaterPresence})`
          );
          foamGrad.addColorStop(1, 'rgba(140, 208, 255, 0)');
          ctx.beginPath();
          ctx.ellipse(
            cx,
            currentRimY,
            foamW,
            4.2 * rimWaterPresence,
            0,
            0,
            Math.PI * 2
          );
          ctx.fillStyle = foamGrad;
          ctx.fill();
        }
        ctx.restore();
      }

      // 3. Real Gravity Droplets (clear glass crown splashes, side-spills, lingering tap drips)
      for (const d of dropletsRef.current) {
        drawDroplet(d);
      }

      ctx.restore();

      if (!prefersReducedMotion) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="absolute inset-0 w-full h-full z-[25] pointer-events-none"
    />
  );
}
