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

export function WaterPhysicsCanvas({
  flowing,
  bucketActive,
  isStage2CD,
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

  const dropletsRef = useRef<Droplet[]>([]);
  const ripplesRef = useRef<Ripple[]>([]);
  const lastSplashSeqRef = useRef<number>(0);
  const lastPassSeqRef = useRef<number>(0);

  // Trigger real gravity side-splash water droplets when a rejected pill deflects left/right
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
          ? 186
          : 168
        : isDesktop
          ? 206
          : 192;

    const count = splashEvent.origin === 'eject' ? 14 : 12;
    for (let i = 0; i < count; i += 1) {
      const spread = Math.random();
      const speedX =
        splashEvent.origin === 'eject'
          ? 115 + spread * 165
          : 95 + spread * 150;
      const speedY =
        splashEvent.origin === 'eject'
          ? -(110 + Math.random() * 145)
          : -(35 + Math.random() * 115);

      dropletsRef.current.push({
        x: cx + splashEvent.side * (8 + Math.random() * 14),
        y: originY + (Math.random() - 0.5) * 10,
        vx: splashEvent.side * speedX,
        vy: speedY,
        r: 1.5 + Math.random() * 2.6,
        life: 0,
        maxLife: 0.72 + Math.random() * 0.45,
        kind: 'spill',
      });
    }

    if (bucketActiveRef.current) {
      ripplesRef.current.push({
        x: cx + splashEvent.side * 16,
        y: isDesktop ? (isStage2CDRef.current ? 186 : 226) : isStage2CDRef.current ? 168 : 210,
        progress: 0,
        speed: 1.3,
        maxRx: isDesktop ? 82 : 68,
        maxRy: isDesktop ? 15 : 12,
        strength: 0.72,
      });
    }
  }, [splashEvent]);

  // Trigger extra splash crown + concentric ripple when a passing pill drops into the bucket
  useEffect(() => {
    if (!passImpactEvent || passImpactEvent.seq === lastPassSeqRef.current) {
      return;
    }
    lastPassSeqRef.current = passImpactEvent.seq;

    const canvas = canvasRef.current;
    if (!canvas || !bucketActiveRef.current) return;
    const width = canvas.clientWidth;
    const isDesktop = width >= 640;
    const cx = width / 2;
    const rimY = isDesktop ? 226 : 210;

    ripplesRef.current.push({
      x: cx + (Math.random() - 0.5) * 10,
      y: rimY,
      progress: 0,
      speed: 1.15,
      maxRx: isDesktop ? 88 : 74,
      maxRy: isDesktop ? 16 : 13,
      strength: 0.9,
    });

    for (let i = 0; i < 6; i += 1) {
      const angle = -Math.PI * (0.2 + Math.random() * 0.6);
      const speed = 95 + Math.random() * 125;
      dropletsRef.current.push({
        x: cx + (Math.random() - 0.5) * 12,
        y: rimY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        r: 1.3 + Math.random() * 1.9,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.28,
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
    let streamHeadY = 111;
    let streamTailY = 111;
    let headVy = 120;
    let tailVy = 0;
    let prevFlowing = false;
    let lingeringDripsLeft = 0;
    let dripCooldown = 0;

    // Animated water surface level interpolation
    let currentRimY = width >= 640 ? 226 : 210;
    let surfaceEnergy = 0;
    let crownSpawnAcc = 0;
    let rippleSpawnAcc = 0;
    let time = 0;
    let lastTs = performance.now();

    const streaks: BubbleStreak[] = Array.from({ length: 10 }, (_, idx) => ({
      t: idx / 10,
      speed: 2.3 + (idx % 4) * 0.55,
      offset: ((idx % 5) - 2) * 0.26,
      len: 0.08 + (idx % 3) * 0.045,
      alpha: 0.45 + (idx % 3) * 0.16,
    }));

    let rafId = 0;

    const drawDroplet = (d: Droplet) => {
      const lifeRatio = d.life / d.maxLife;
      const alpha = Math.max(0, Math.sin(Math.min(1, lifeRatio) * Math.PI)) * 0.92;
      if (alpha <= 0.01) return;

      const speed = Math.hypot(d.vx, d.vy);
      const angle = Math.atan2(d.vy, d.vx);
      const stretch = Math.min(2.4, 1 + speed / 260);

      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(angle);

      // Translucent water teardrop body
      ctx.beginPath();
      ctx.ellipse(0, 0, d.r * stretch, d.r * 0.85, 0, 0, Math.PI * 2);
      const grad = ctx.createRadialGradient(
        -d.r * 0.25,
        -d.r * 0.25,
        d.r * 0.1,
        0,
        0,
        d.r * stretch
      );
      grad.addColorStop(0, `rgba(240, 250, 255, ${alpha})`);
      grad.addColorStop(0.55, `rgba(74, 176, 255, ${alpha * 0.72})`);
      grad.addColorStop(1, `rgba(0, 102, 204, ${alpha * 0.45})`);
      ctx.fillStyle = grad;
      ctx.fill();

      // Tiny crisp specular catchlight
      ctx.beginPath();
      ctx.arc(-d.r * 0.28, -d.r * 0.24, Math.max(0.6, d.r * 0.34), 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.95})`;
      ctx.fill();

      ctx.restore();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.035, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      time += dt;

      const isDesktop = width >= 640;
      const cx = width / 2;
      const spoutY = isDesktop ? 110 : 96;
      const targetRimY = isStage2CDRef.current
        ? isDesktop
          ? 186
          : 168
        : isDesktop
          ? 226
          : 210;
      const rimRx = isStage2CDRef.current
        ? isDesktop
          ? 92
          : 78
        : isDesktop
          ? 85
          : 72;
      const rimRy = isStage2CDRef.current
        ? isDesktop
          ? 15
          : 13
        : isDesktop
          ? 14
          : 12;

      // Smoothly track bucket vertical shift when moving to Stage 2C/2D
      currentRimY += (targetRimY - currentRimY) * Math.min(1, dt * 8);

      const isFlowing = flowingRef.current;
      const isBucketVisible = bucketActiveRef.current;

      // Detect tap opening / closing transitions for physical head & tail fall
      if (isFlowing && !prevFlowing) {
        streamActive = true;
        streamHeadY = spoutY;
        streamTailY = spoutY;
        headVy = 135;
        tailVy = 0;
        lingeringDripsLeft = 0;
      } else if (!isFlowing && prevFlowing) {
        tailVy = 95;
        lingeringDripsLeft = 3;
        dripCooldown = 0.22;
      }
      prevFlowing = isFlowing;

      const gravity = 1950;
      let streamHittingSurface = false;

      if (isFlowing) {
        streamActive = true;
        streamTailY = spoutY;
        if (streamHeadY < currentRimY) {
          headVy += gravity * dt;
          streamHeadY = Math.min(currentRimY, streamHeadY + headVy * dt);
          if (streamHeadY >= currentRimY) {
            // Initial impact splash crown when falling water first hits bucket
            for (let i = 0; i < 10; i += 1) {
              const angle = -Math.PI * (0.15 + Math.random() * 0.7);
              const speed = 110 + Math.random() * 145;
              dropletsRef.current.push({
                x: cx + (Math.random() - 0.5) * 10,
                y: currentRimY,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                r: 1.4 + Math.random() * 2.1,
                life: 0,
                maxLife: 0.48 + Math.random() * 0.25,
                kind: 'crown',
              });
            }
          }
        } else {
          streamHeadY = currentRimY;
          streamHittingSurface = true;
        }
      } else if (streamActive) {
        // Detached water column falls into the bucket under gravity
        tailVy += gravity * dt;
        streamTailY += tailVy * dt;
        if (streamHeadY < currentRimY) {
          headVy += gravity * dt;
          streamHeadY = Math.min(currentRimY, streamHeadY + headVy * dt);
        }
        if (streamTailY >= currentRimY) {
          streamActive = false;
        } else if (streamHeadY >= currentRimY) {
          streamHittingSurface = true;
        }
      }

      // Lingering gravity drips right after tap shuts off
      if (!isFlowing && lingeringDripsLeft > 0) {
        dripCooldown -= dt;
        if (dripCooldown <= 0) {
          lingeringDripsLeft -= 1;
          dripCooldown = 0.28 + Math.random() * 0.22;
          dropletsRef.current.push({
            x: cx + (Math.random() - 0.5) * 2,
            y: spoutY + 2,
            vx: (Math.random() - 0.5) * 8,
            vy: 35,
            r: 2.3 + Math.random() * 0.8,
            life: 0,
            maxLife: 0.75,
            kind: 'drip',
          });
        }
      }

      // Surface energy smoothly rises when stream impacts and calms down smoothly when closed
      const targetEnergy = streamHittingSurface ? 1 : isStage2CDRef.current ? 0.32 : 0.08;
      surfaceEnergy += (targetEnergy - surfaceEnergy) * Math.min(1, dt * 4.5);

      // Continuous micro-crown splash & concentric ripples while water pours into bucket
      if (streamHittingSurface && isBucketVisible && !prefersReducedMotion) {
        crownSpawnAcc += dt;
        while (crownSpawnAcc >= 0.042) {
          crownSpawnAcc -= 0.042;
          const angle = -Math.PI * (0.14 + Math.random() * 0.72);
          const speed = 78 + Math.random() * 140;
          dropletsRef.current.push({
            x: cx + (Math.random() - 0.5) * 10,
            y: currentRimY,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            r: 1.15 + Math.random() * 1.85,
            life: 0,
            maxLife: 0.36 + Math.random() * 0.28,
            kind: 'crown',
          });
        }

        rippleSpawnAcc += dt;
        while (rippleSpawnAcc >= 0.28) {
          rippleSpawnAcc -= 0.28;
          ripplesRef.current.push({
            x: cx + (Math.random() - 0.5) * 8,
            y: currentRimY + (Math.random() - 0.5) * 2,
            progress: 0,
            speed: 0.92 + Math.random() * 0.35,
            maxRx: rimRx * (0.78 + Math.random() * 0.18),
            maxRy: rimRy * (0.78 + Math.random() * 0.18),
            strength: 0.65 + Math.random() * 0.25,
          });
        }
      }

      // Step droplet physics (Euler gravity + drag)
      const nextDroplets: Droplet[] = [];
      for (const d of dropletsRef.current) {
        d.life += dt;
        if (d.life >= d.maxLife) continue;
        const dropGravity = d.kind === 'drip' ? 1650 : 1180;
        d.vy += dropGravity * dt;
        d.vx *= 0.992;
        d.x += d.vx * dt;
        d.y += d.vy * dt;

        // If a falling tap drip hits the bucket water surface, spawn a clean ripple!
        if (d.kind === 'drip' && isBucketVisible && d.y >= currentRimY) {
          ripplesRef.current.push({
            x: d.x,
            y: currentRimY,
            progress: 0,
            speed: 1.05,
            maxRx: rimRx * 0.62,
            maxRy: rimRy * 0.62,
            strength: 0.65,
          });
          continue;
        }

        // Crown droplets settle back into the bucket surface
        if (d.kind === 'crown' && d.vy > 0 && d.y > currentRimY + 6) {
          continue;
        }

        // Keep droplets within stage vertical bounds
        if (d.y > height + 16) continue;
        nextDroplets.push(d);
      }
      dropletsRef.current = nextDroplets.slice(-90);

      // Step elliptical ripples
      const nextRipples: Ripple[] = [];
      for (const rip of ripplesRef.current) {
        rip.progress += dt * rip.speed;
        if (rip.progress < 1) {
          nextRipples.push(rip);
        }
      }
      ripplesRef.current = nextRipples.slice(-18);

      // ---------------- RENDER ----------------
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      // 1. Living water meniscus & ripples inside the open white bucket rim
      if (isBucketVisible) {
        ctx.save();
        // Translucent pooled water surface inside bucket mouth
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
          `rgba(56, 174, 255, ${0.22 + surfaceEnergy * 0.14})`
        );
        poolGrad.addColorStop(
          0.62,
          `rgba(0, 113, 227, ${0.11 + surfaceEnergy * 0.08})`
        );
        poolGrad.addColorStop(1, 'rgba(0, 113, 227, 0.01)');

        ctx.beginPath();
        ctx.ellipse(cx, currentRimY, rimRx, rimRy, 0, 0, Math.PI * 2);
        ctx.fillStyle = poolGrad;
        ctx.fill();

        // Subtle animated specular wave glints across water surface
        const glintAlpha = 0.25 + surfaceEnergy * 0.45;
        ctx.strokeStyle = `rgba(255, 255, 255, ${glintAlpha})`;
        ctx.lineWidth = 1.4;
        for (let w = -1; w <= 1; w += 1) {
          const wy = currentRimY + w * 3.5;
          const waveShift = Math.sin(time * 5.2 + w * 1.7) * 9;
          const halfSpan = rimRx * (0.48 - Math.abs(w) * 0.14);
          ctx.beginPath();
          ctx.moveTo(cx - halfSpan + waveShift, wy);
          ctx.quadraticCurveTo(
            cx + waveShift,
            wy - 1.8 * Math.sin(time * 7 + w),
            cx + halfSpan + waveShift,
            wy
          );
          ctx.stroke();
        }

        // Expanding concentric elliptical ripples
        for (const rip of ripplesRef.current) {
          const ease = 1 - Math.pow(1 - rip.progress, 2);
          const alpha = (1 - rip.progress) * rip.strength * 0.55;
          const rx = 8 + ease * (rip.maxRx - 8);
          const ry = 2.5 + ease * (rip.maxRy - 2.5);

          ctx.beginPath();
          ctx.ellipse(rip.x, rip.y, rx, ry, 0, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(0, 113, 227, ${alpha})`;
          ctx.lineWidth = 1.35 * (1 - rip.progress * 0.4);
          ctx.stroke();

          ctx.beginPath();
          ctx.ellipse(rip.x, rip.y - 0.8, rx * 0.94, ry * 0.9, 0, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 1.15})`;
          ctx.lineWidth = 0.9;
          ctx.stroke();
        }
        ctx.restore();
      }

      // 2. Refractive Bernoulli-tapered Water Stream (spout -> bucket rim)
      if (streamActive && streamHeadY > streamTailY + 2) {
        const y0 = streamTailY;
        const y1 = streamHeadY;
        const totalSpan = Math.max(1, currentRimY - spoutY);
        const segments = 36;

        const leftPts: Array<{ x: number; y: number }> = [];
        const rightPts: Array<{ x: number; y: number }> = [];

        for (let i = 0; i <= segments; i += 1) {
          const f = i / segments;
          const y = y0 + (y1 - y0) * f;
          const tGlobal = Math.max(0, Math.min(1, (y - spoutY) / totalSpan));

          // Bernoulli gravity narrowing: wider at nozzle, tighter as velocity grows, subtle splash flare at impact
          let halfW = (isDesktop ? 7.6 : 6.8) / Math.pow(1 + 2.4 * tGlobal, 0.4);
          if (streamHittingSurface && tGlobal > 0.88) {
            const impactF = (tGlobal - 0.88) / 0.12;
            halfW += impactF * impactF * 4.8;
          }
          // Taper cleanly at detached falling head or tail tips
          if (!isFlowing && f < 0.12) {
            halfW *= 0.35 + (f / 0.12) * 0.65;
          }
          if (streamHeadY < currentRimY && f > 0.86) {
            halfW *= Math.max(0.25, 1 - ((f - 0.86) / 0.14) * 0.72);
          }

          // Traveling capillary surface waves along left & right walls
          const sway = Math.sin(tGlobal * 7.5 - time * 11.5) * 1.15 * tGlobal;
          const rippleL =
            Math.sin(tGlobal * 18 - time * 17.5) * 0.95 +
            Math.sin(tGlobal * 31 - time * 24) * 0.42;
          const rippleR =
            Math.sin(tGlobal * 17 - time * 16.8 + 1.3) * 0.95 +
            Math.sin(tGlobal * 29 - time * 23.2 + 0.7) * 0.42;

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

        // Pass A: Soft outer refractive mist aura
        ctx.save();
        traceStreamPath();
        ctx.shadowColor = 'rgba(0, 122, 238, 0.22)';
        ctx.shadowBlur = 10;
        ctx.fillStyle = 'rgba(38, 156, 255, 0.16)';
        ctx.fill();
        ctx.restore();

        // Pass B: Crystal-clear refractive body with Fresnel glass edges
        ctx.save();
        traceStreamPath();
        const bodyGrad = ctx.createLinearGradient(cx - 10, 0, cx + 10, 0);
        bodyGrad.addColorStop(0, 'rgba(0, 98, 204, 0.48)');
        bodyGrad.addColorStop(0.24, 'rgba(98, 196, 255, 0.42)');
        bodyGrad.addColorStop(0.46, 'rgba(244, 251, 255, 0.88)');
        bodyGrad.addColorStop(0.7, 'rgba(64, 174, 255, 0.46)');
        bodyGrad.addColorStop(1, 'rgba(0, 88, 192, 0.44)');
        ctx.fillStyle = bodyGrad;
        ctx.fill();

        // Pass C: Clip inside stream and render gravity-accelerated specular caustic threads
        ctx.clip();
        for (const s of streaks) {
          s.t += dt * s.speed * (0.7 + s.t * 1.1);
          if (s.t > 1.2) s.t -= 1.3;

          const sy0 = spoutY + s.t * totalSpan;
          const sy1 = sy0 + s.len * totalSpan * (1 + s.t * 0.7);
          const sx = cx + s.offset * 8 + Math.sin(s.t * 9 - time * 12) * 1.2;

          const streakGrad = ctx.createLinearGradient(sx, sy0, sx, sy1);
          streakGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
          streakGrad.addColorStop(0.5, `rgba(255, 255, 255, ${s.alpha})`);
          streakGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');

          ctx.strokeStyle = streakGrad;
          ctx.lineWidth = 1.6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(sx, sy0);
          ctx.lineTo(sx, sy1);
          ctx.stroke();
        }
        ctx.restore();

        // Pass D: Crisp refractive left/right meniscus edge highlights
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(leftPts[0].x + 1.2, leftPts[0].y);
        for (let i = 1; i < leftPts.length; i += 1) {
          ctx.lineTo(leftPts[i].x + 1.2, leftPts[i].y);
        }
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.lineWidth = 1.15;
        ctx.stroke();

        // White frothy impact collar where stream meets bucket water
        if (streamHittingSurface && isBucketVisible) {
          const foamW = 11 + Math.sin(time * 22) * 2.5;
          const foamGrad = ctx.createRadialGradient(
            cx,
            currentRimY,
            1,
            cx,
            currentRimY,
            foamW
          );
          foamGrad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
          foamGrad.addColorStop(0.55, 'rgba(182, 228, 255, 0.65)');
          foamGrad.addColorStop(1, 'rgba(0, 113, 227, 0)');
          ctx.beginPath();
          ctx.ellipse(cx, currentRimY, foamW, 5.2, 0, 0, Math.PI * 2);
          ctx.fillStyle = foamGrad;
          ctx.fill();
        }
        ctx.restore();
      }

      // 3. Real Gravity Droplets (crown splashes, rejected side-spills, lingering tap drips)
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
