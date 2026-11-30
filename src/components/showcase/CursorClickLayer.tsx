import React, { useEffect, useRef } from 'react';

export interface CursorClickLayerProps {
  disabled?: boolean;
  intensity?: 'full' | 'subtle';
}

interface SparkBurst {
  x: number;
  y: number;
  startedAt: number;
  duration: number;
  radius: number;
  rays: number;
  alpha: number;
  reduced: boolean;
  colors: string[];
  angleOffset: number;
}

const FULL_COLORS = ['#D97706', '#1D4ED8', '#047857'];
const SUBTLE_COLORS = ['#D97706', '#475569'];

export const CursorClickLayer: React.FC<CursorClickLayerProps> = ({
  disabled = false,
  intensity = 'full',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (disabled) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    const reducedMq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const coarseMq = window.matchMedia?.('(pointer: coarse)');
    let reducedMotion = Boolean(reducedMq?.matches);
    let coarsePointer = Boolean(coarseMq?.matches);

    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = 0;
    let lastTime = 0;

    const bursts: SparkBurst[] = [];
    const halo = {
      active: false,
      targetX: -200,
      targetY: -200,
      x: -200,
      y: -200,
      opacity: 0,
    };

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const wake = () => {
      if (!rafId && !document.hidden) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      ctx.clearRect(0, 0, width, height);

      // Halo smoothing (mouse-only, intensity="full", non-reduced-motion)
      const allowHalo = intensity === 'full' && !reducedMotion && !coarsePointer;
      const targetOpacity = allowHalo && halo.active ? 1 : 0;
      const lerp = 1 - Math.exp(-dt * 18);
      halo.opacity += (targetOpacity - halo.opacity) * lerp;
      halo.x += (halo.targetX - halo.x) * lerp;
      halo.y += (halo.targetY - halo.y) * lerp;

      if (halo.opacity > 0.01 && allowHalo) {
        const radius = 26;
        const grad = ctx.createRadialGradient(
          halo.x,
          halo.y,
          2,
          halo.x,
          halo.y,
          radius
        );
        grad.addColorStop(0, `rgba(217, 119, 6, ${(0.11 * halo.opacity).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(217, 119, 6, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(halo.x, halo.y, radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = `rgba(217, 119, 6, ${(0.18 * halo.opacity).toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(halo.x, halo.y, radius * 0.72, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Click sparks
      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i];
        const elapsed = now - b.startedAt;
        if (elapsed >= b.duration) {
          bursts.splice(i, 1);
          continue;
        }
        const progress = Math.max(0, Math.min(1, elapsed / b.duration));
        const easeOut = 1 - Math.pow(1 - progress, 3);
        const fade = (1 - progress) * b.alpha;

        if (b.reduced) {
          ctx.save();
          ctx.globalAlpha = fade;
          ctx.strokeStyle = b.colors[0];
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(b.x, b.y, 12, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
          continue;
        }

        // Expanding outer editorial ring
        ctx.save();
        ctx.globalAlpha = fade * 0.55;
        ctx.strokeStyle = b.colors[0];
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.arc(b.x, b.y, 4 + easeOut * (b.radius * 0.85), 0, Math.PI * 2);
        ctx.stroke();

        // Radial spark rays
        ctx.lineCap = 'round';
        ctx.lineWidth = intensity === 'subtle' ? 1.5 : 2;
        for (let r = 0; r < b.rays; r++) {
          const angle = b.angleOffset + (r / b.rays) * Math.PI * 2;
          const inner = 4 + easeOut * (b.radius * 0.45);
          const outer = inner + (1 - progress) * (b.radius * 0.55);
          ctx.globalAlpha = fade;
          ctx.strokeStyle = b.colors[r % b.colors.length];
          ctx.beginPath();
          ctx.moveTo(
            b.x + Math.cos(angle) * inner,
            b.y + Math.sin(angle) * inner
          );
          ctx.lineTo(
            b.x + Math.cos(angle) * outer,
            b.y + Math.sin(angle) * outer
          );
          ctx.stroke();
        }
        ctx.restore();
      }

      const haloSettled =
        (!allowHalo || (!halo.active && halo.opacity <= 0.01)) &&
        Math.abs(halo.x - halo.targetX) < 0.25 &&
        Math.abs(halo.y - halo.targetY) < 0.25;

      if (bursts.length > 0 || (allowHalo && (halo.active || !haloSettled))) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    };

    const onPointerDown = (ev: PointerEvent) => {
      if (ev.pointerType === 'mouse' && ev.button !== 0) return;
      const target = ev.target as Element | null;
      if (target?.closest?.('[data-local-spark]')) return;

      if (reducedMotion) {
        bursts.push({
          x: ev.clientX,
          y: ev.clientY,
          startedAt: performance.now(),
          duration: 220,
          radius: 12,
          rays: 0,
          alpha: 0.35,
          reduced: true,
          colors: ['#D97706'],
          angleOffset: 0,
        });
      } else if (intensity === 'subtle') {
        bursts.push({
          x: ev.clientX,
          y: ev.clientY,
          startedAt: performance.now(),
          duration: 280,
          radius: 16,
          rays: 6,
          alpha: 0.45,
          reduced: false,
          colors: SUBTLE_COLORS,
          angleOffset: Math.random() * Math.PI,
        });
      } else {
        bursts.push({
          x: ev.clientX,
          y: ev.clientY,
          startedAt: performance.now(),
          duration: 420,
          radius: 26,
          rays: 8,
          alpha: 0.85,
          reduced: false,
          colors: FULL_COLORS,
          angleOffset: Math.random() * Math.PI,
        });
      }
      if (bursts.length > 20) bursts.shift();
      wake();
    };

    const onPointerMove = (ev: PointerEvent) => {
      if (
        ev.pointerType !== 'mouse' ||
        coarsePointer ||
        intensity !== 'full' ||
        reducedMotion
      ) {
        return;
      }
      if (!halo.active) {
        halo.x = ev.clientX;
        halo.y = ev.clientY;
      }
      halo.targetX = ev.clientX;
      halo.targetY = ev.clientY;
      halo.active = true;
      wake();
    };

    const onLeave = () => {
      halo.active = false;
      wake();
    };

    const onVisibility = () => {
      if (document.hidden) {
        halo.active = false;
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (bursts.length > 0) {
        wake();
      }
    };

    const onReducedChange = (ev: MediaQueryListEvent) => {
      reducedMotion = ev.matches;
      if (reducedMotion) {
        halo.active = false;
        halo.opacity = 0;
      }
    };
    const onCoarseChange = (ev: MediaQueryListEvent) => {
      coarsePointer = ev.matches;
      if (coarsePointer) {
        halo.active = false;
        halo.opacity = 0;
      }
    };

    resize();
    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, {
      capture: true,
      passive: true,
    });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onLeave);
    window.addEventListener('blur', onLeave);
    document.addEventListener('visibilitychange', onVisibility);
    reducedMq?.addEventListener('change', onReducedChange);
    coarseMq?.addEventListener('change', onCoarseChange);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointerdown', onPointerDown, {
        capture: true,
      });
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('blur', onLeave);
      document.removeEventListener('visibilitychange', onVisibility);
      reducedMq?.removeEventListener('change', onReducedChange);
      coarseMq?.removeEventListener('change', onCoarseChange);
    };
  }, [disabled, intensity]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-cursor-intensity={intensity}
      className="pointer-events-none fixed inset-0 z-[900] h-full w-full overflow-hidden"
    />
  );
};
