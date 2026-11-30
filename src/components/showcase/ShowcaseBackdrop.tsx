import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';

const Aurora = lazy(() => import('../reactbits/Aurora'));
const DotGrid = lazy(() => import('../reactbits/DotGrid'));
const Threads = lazy(() => import('../reactbits/Threads'));
const Topography = lazy(() => import('../reactbits/Topography'));
const Waves = lazy(() => import('../reactbits/Waves'));

export type ShowcaseBackdropVariant =
  | 'topography'
  | 'aurora'
  | 'dotgrid'
  | 'waves'
  | 'threads'
  | 'editorial-mesh';

export interface ShowcaseBackdropProps {
  variant?: ShowcaseBackdropVariant;
  paused?: boolean;
  className?: string;
}

function detectWebgl2Support(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

const EditorialMeshCanvas: React.FC<{ paused: boolean }> = ({ paused }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = 0;
    let height = 0;
    let dpr = 1;

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawFrame = (timeMs: number) => {
      ctx.clearRect(0, 0, width, height);
      const t = paused ? 0 : timeMs * 0.00035;

      // Subtle drifting editorial contour waves
      ctx.lineWidth = 1;
      const lineCount = 6;
      for (let i = 0; i < lineCount; i++) {
        const ratio = i / (lineCount - 1);
        const baseY = height * (0.2 + ratio * 0.65);
        ctx.beginPath();
        ctx.strokeStyle =
          i % 2 === 0
            ? 'rgba(217, 119, 6, 0.075)'
            : 'rgba(29, 78, 216, 0.055)';
        for (let x = 0; x <= width; x += 28) {
          const waveA = Math.sin(x * 0.0045 + t + i * 0.85) * 18;
          const waveB = Math.cos(x * 0.0022 - t * 0.7 + i) * 10;
          const y = baseY + waveA + waveB;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      // Subtle architectural coordinate intersections
      const spacing = 48;
      ctx.fillStyle = 'rgba(20, 24, 32, 0.065)';
      for (let x = spacing / 2; x < width; x += spacing) {
        for (let y = spacing / 2; y < height; y += spacing) {
          const pulse = paused
            ? 0
            : Math.sin(t * 2 + x * 0.015 + y * 0.015) * 0.45;
          const r = 1.15 + pulse * 0.35;
          ctx.beginPath();
          ctx.arc(x, y, Math.max(0.6, r), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    resize();
    drawFrame(0);

    const onResize = () => {
      resize();
      if (paused) drawFrame(0);
    };
    window.addEventListener('resize', onResize, { passive: true });

    let hidden = document.visibilityState === 'hidden';
    const onVisibility = () => {
      hidden = document.visibilityState === 'hidden';
      if (!hidden && !paused && !rafId) {
        rafId = requestAnimationFrame(loop);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    const loop = (now: number) => {
      if (paused || hidden) {
        rafId = 0;
        return;
      }
      drawFrame(now);
      rafId = requestAnimationFrame(loop);
    };

    if (!paused && !hidden) {
      rafId = requestAnimationFrame(loop);
    }

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [paused]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
};

export const ShowcaseBackdrop: React.FC<ShowcaseBackdropProps> = ({
  variant = 'editorial-mesh',
  paused = false,
  className = '',
}) => {
  const [reducedMotion, setReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  const [webgl2Available, setWebgl2Available] = useState<boolean>(() =>
    detectWebgl2Support()
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (ev: MediaQueryListEvent) => setReducedMotion(ev.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (variant !== 'editorial-mesh') {
      setWebgl2Available(detectWebgl2Support());
    }
  }, [variant]);

  const effectivePaused = paused || reducedMotion;
  const activeVariant: ShowcaseBackdropVariant =
    variant !== 'editorial-mesh' && !webgl2Available ? 'editorial-mesh' : variant;

  return (
    <div
      aria-hidden="true"
      data-showcase-backdrop={activeVariant}
      className={[
        'pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#FAF8F3]',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {/* Always-present warm cream -> parchment Daylight Editorial base wash */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: [
            'radial-gradient(64% 52% at 14% 10%, rgba(217, 119, 6, 0.065), transparent 72%)',
            'radial-gradient(58% 50% at 88% 18%, rgba(29, 78, 216, 0.055), transparent 70%)',
            'radial-gradient(60% 54% at 50% 94%, rgba(4, 120, 87, 0.045), transparent 72%)',
            'linear-gradient(180deg, #FAF8F3 0%, #F2EDE2 100%)',
          ].join(', '),
        }}
      />

      {/* Architectural 32px hairline grid */}
      <div
        className="pointer-events-none absolute inset-0 opacity-60"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(20, 24, 32, 0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(20, 24, 32, 0.03) 1px, transparent 1px)',
          backgroundSize: '32px 32px',
        }}
      />

      {activeVariant === 'editorial-mesh' && (
        <EditorialMeshCanvas paused={effectivePaused} />
      )}

      <Suspense fallback={null}>
      {activeVariant === 'topography' && (
        <div className="pointer-events-none absolute inset-0">
          <Topography
            lightMode={true}
            color="#B45309"
            lineCount={18}
            lineWidth={1.1}
            majorLines={true}
            elevation={0.95}
            scale={1.2}
            detail={0.3}
            tilt={34}
            speed={effectivePaused ? 0 : 0.12}
            morph={effectivePaused ? 0 : 0.12}
            glow={0.08}
            fog={0.45}
            opacity={0.18}
            markers="none"
            glitch={0}
            intro={false}
            mouseInteraction={!effectivePaused}
            className="pointer-events-none"
          />
        </div>
      )}

      {activeVariant === 'aurora' && (
        <div className="pointer-events-none absolute inset-0">
          <Aurora
            lightMode={true}
            colorStops={['#D97706', '#1D4ED8', '#047857']}
            amplitude={0.85}
            blend={0.65}
            speed={0.45}
            height={0.38}
            layers={2}
            opacity={0.2}
            glow={0.3}
            intro={false}
            paused={effectivePaused}
            className="pointer-events-none"
          />
        </div>
      )}

      {activeVariant === 'dotgrid' && (
        <div className="pointer-events-none absolute inset-0">
          <DotGrid
            baseColor="#D6CFC2"
            activeColor="#D97706"
            dotSize={3.5}
            gap={26}
            proximity={130}
            strength={0.55}
            glow={0.25}
            opacity={0.55}
            intro={false}
            paused={effectivePaused}
            className="pointer-events-none"
          />
        </div>
      )}

      {activeVariant === 'waves' && (
        <div className="pointer-events-none absolute inset-0">
          <Waves
            lightMode={true}
            lineColor="#B45309"
            accentColor="#1D4ED8"
            spacing={22}
            lineWidth={1}
            amplitude={24}
            speed={0.45}
            opacity={0.22}
            intro={false}
            paused={effectivePaused}
            className="pointer-events-none"
          />
        </div>
      )}

      {activeVariant === 'threads' && (
        <div className="pointer-events-none absolute inset-0">
          <Threads
            color="#D97706"
            accentColor="#1D4ED8"
            lineCount={42}
            amplitude={1.1}
            speed={0.35}
            brightness={0.95}
            opacity={0.2}
            paused={effectivePaused}
            className="pointer-events-none"
          />
        </div>
      )}
      </Suspense>
    </div>
  );
};
