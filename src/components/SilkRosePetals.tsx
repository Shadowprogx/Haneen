import React, { useEffect, useRef } from 'react';

interface Petal {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rotZ: number;
  rotZSpeed: number;
  flipPhase: number;
  flipSpeed: number;
  swayPhase: number;
  swayFreq: number;
  depth: number; // 0.4..1.0 parallax & blur realism
  hueShift: number;
}

interface DustMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  phase: number;
  speed: number;
}

/**
 * Renders lifelike tumbling silk rose petals with 3D foreshortening & specular shading
 * plus drifting golden bokeh dust motes for a cinema-grade romantic entrance atmosphere.
 */
export const SilkRosePetals: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize, { passive: true });

    const petalCount = width < 640 ? 16 : 26;
    const makePetal = (randomY: boolean): Petal => {
      const depth = 0.45 + Math.random() * 0.55;
      return {
        x: Math.random() * (width + 120) - 60,
        y: randomY ? Math.random() * height : -30 - Math.random() * 140,
        vx: (0.18 + Math.random() * 0.45) * depth,
        vy: (0.45 + Math.random() * 0.72) * depth,
        size: (10 + Math.random() * 13) * depth,
        rotZ: Math.random() * Math.PI * 2,
        rotZSpeed: (Math.random() - 0.5) * 0.018,
        flipPhase: Math.random() * Math.PI * 2,
        flipSpeed: 0.018 + Math.random() * 0.025,
        swayPhase: Math.random() * Math.PI * 2,
        swayFreq: 0.014 + Math.random() * 0.014,
        depth,
        hueShift: Math.random(),
      };
    };

    const petals: Petal[] = Array.from({ length: petalCount }, () => makePetal(true));

    const moteCount = width < 640 ? 22 : 38;
    const motes: DustMote[] = Array.from({ length: moteCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.16,
      vy: -0.08 - Math.random() * 0.22,
      r: 0.9 + Math.random() * 2.1,
      phase: Math.random() * Math.PI * 2,
      speed: 0.025 + Math.random() * 0.03,
    }));

    // Subtle pointer breeze so moving the cursor gently parts the drifting petals
    let windX = 0;
    let lastPtrX = width * 0.5;
    const onPointerMove = (e: PointerEvent) => {
      const dx = e.clientX - lastPtrX;
      lastPtrX = e.clientX;
      windX = Math.max(-2.2, Math.min(2.2, windX + dx * 0.018));
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    let rafId = 0;

    const drawRealisticPetal = (p: Petal) => {
      const flipCos = Math.cos(p.flipPhase);
      const scaleY = 0.28 + Math.abs(flipCos) * 0.72;
      const isBacklit = flipCos < 0;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotZ);
      ctx.scale(1, scaleY);
      ctx.globalAlpha = (0.34 + p.depth * 0.52) * (0.78 + Math.abs(flipCos) * 0.22);

      const s = p.size;
      const grad = ctx.createLinearGradient(-s * 0.6, -s * 0.8, s * 0.7, s * 0.9);
      if (isBacklit) {
        grad.addColorStop(0, p.hueShift > 0.5 ? '#ffe3f1' : '#ffd1e8');
        grad.addColorStop(0.55, '#f472b6');
        grad.addColorStop(1, '#9d174d');
      } else {
        grad.addColorStop(0, '#fff0f7');
        grad.addColorStop(0.35, p.hueShift > 0.45 ? '#ff85c0' : '#f45b9b');
        grad.addColorStop(1, '#831843');
      }

      // Organic cupped rose petal silhouette with delicate notched upper lip
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, s * 0.85);
      ctx.bezierCurveTo(-s * 0.95, s * 0.45, -s * 0.98, -s * 0.55, -s * 0.22, -s * 0.85);
      ctx.quadraticCurveTo(0, -s * 0.66, s * 0.24, -s * 0.85);
      ctx.bezierCurveTo(s * 0.98, -s * 0.52, s * 0.92, s * 0.48, 0, s * 0.85);
      ctx.closePath();
      ctx.fill();

      // Subtle silky specular edge sheen catching the warm spotlight
      ctx.strokeStyle = 'rgba(255, 232, 244, 0.36)';
      ctx.lineWidth = 0.7;
      ctx.stroke();

      ctx.restore();
    };

    const render = () => {
      ctx.clearRect(0, 0, width, height);
      windX *= 0.95;

      // 1. Twinkling golden champagne starlight dust motes
      for (let i = 0; i < motes.length; i++) {
        const m = motes[i];
        m.x += m.vx + windX * 0.12;
        m.y += m.vy;
        m.phase += m.speed;

        if (m.y < -10) {
          m.y = height + 10;
          m.x = Math.random() * width;
        }
        if (m.x < -10) m.x = width + 10;
        if (m.x > width + 10) m.x = -10;

        const twinkle = 0.22 + 0.58 * (0.5 + 0.5 * Math.sin(m.phase));
        ctx.save();
        ctx.globalAlpha = twinkle;
        ctx.fillStyle = i % 3 === 0 ? '#fde68a' : '#ffd9ec';
        ctx.shadowColor = i % 3 === 0 ? '#fbbf24' : '#ff9ec7';
        ctx.shadowBlur = 7;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 2. Tumbling realistic 3D silk rose petals
      for (let i = 0; i < petals.length; i++) {
        const p = petals[i];
        p.swayPhase += p.swayFreq;
        p.flipPhase += p.flipSpeed;
        p.rotZ += p.rotZSpeed + windX * 0.004;
        p.x += p.vx + Math.sin(p.swayPhase) * 0.65 * p.depth + windX * p.depth * 0.45;
        p.y += p.vy + Math.cos(p.swayPhase * 0.7) * 0.14;

        if (p.y > height + 36 || p.x > width + 80 || p.x < -80) {
          const reset = makePetal(false);
          petals[i] = reset;
          continue;
        }

        drawRealisticPetal(p);
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[5] h-full w-full"
    />
  );
};
