import React, { useEffect, useRef } from 'react';

interface RomanticParticlesProps {
  theme: 'dark' | 'light';
  density?: number;
}

interface FloatingHeart {
  x: number;
  y: number;
  size: number;
  speedY: number;
  driftX: number;
  phase: number;
  opacity: number;
  rotation: number;
  rotSpeed: number;
  color: string;
}

interface SparkleParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

function drawHeartPath(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  ctx.beginPath();
  const topCurveHeight = size * 0.3;
  ctx.moveTo(x, y + topCurveHeight);
  ctx.bezierCurveTo(x, y, x - size / 2, y, x - size / 2, y + topCurveHeight);
  ctx.bezierCurveTo(
    x - size / 2,
    y + (size + topCurveHeight) / 2,
    x,
    y + (size + topCurveHeight) / 1.15,
    x,
    y + size
  );
  ctx.bezierCurveTo(
    x,
    y + (size + topCurveHeight) / 1.15,
    x + size / 2,
    y + (size + topCurveHeight) / 2,
    x + size / 2,
    y + topCurveHeight
  );
  ctx.bezierCurveTo(x + size / 2, y, x, y, x, y + topCurveHeight);
  ctx.closePath();
}

export const RomanticParticles: React.FC<RomanticParticlesProps> = ({ theme, density = 22 }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const themeRef = useRef(theme);
  themeRef.current = theme;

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
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const darkColors = ['#ff8fc4', '#ffb7d8', '#f45b9b', '#ffd9ea', '#e879a8'];
    const lightColors = ['#f472b6', '#ec4899', '#f9a8d4', '#e879a8', '#fbcfe8'];

    const hearts: FloatingHeart[] = Array.from({ length: density }, () => {
      const palette = themeRef.current === 'dark' ? darkColors : lightColors;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        size: 6 + Math.random() * 11,
        speedY: 0.22 + Math.random() * 0.45,
        driftX: (Math.random() - 0.5) * 0.35,
        phase: Math.random() * Math.PI * 2,
        opacity: 0.14 + Math.random() * 0.32,
        rotation: (Math.random() - 0.5) * 0.6,
        rotSpeed: (Math.random() - 0.5) * 0.008,
        color: palette[Math.floor(Math.random() * palette.length)],
      };
    });

    const sparkles: SparkleParticle[] = [];
    let lastSpawn = 0;

    const spawnSparkles = (x: number, y: number, count: number) => {
      const palette = themeRef.current === 'dark' ? darkColors : lightColors;
      for (let i = 0; i < count; i++) {
        if (sparkles.length > 65) sparkles.shift();
        const angle = Math.random() * Math.PI * 2;
        const speed = 0.4 + Math.random() * 1.4;
        sparkles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.35,
          life: 0,
          maxLife: 28 + Math.random() * 24,
          size: 1.6 + Math.random() * 2.8,
          color: palette[Math.floor(Math.random() * palette.length)],
        });
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastSpawn < 45) return;
      lastSpawn = now;
      spawnSparkles(e.clientX, e.clientY, 2);
    };

    const onPointerDown = (e: PointerEvent) => {
      spawnSparkles(e.clientX, e.clientY, 7);
    };

    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });

    let frameId = 0;
    let time = 0;

    const render = () => {
      time += 0.016;
      ctx.clearRect(0, 0, width, height);

      // Floating romantic hearts
      for (let i = 0; i < hearts.length; i++) {
        const h = hearts[i];
        h.y -= h.speedY;
        h.x += h.driftX + Math.sin(time * 0.9 + h.phase) * 0.25;
        h.rotation += h.rotSpeed;

        if (h.y < -30) {
          h.y = height + 24;
          h.x = Math.random() * width;
        }
        if (h.x < -30) h.x = width + 20;
        if (h.x > width + 30) h.x = -20;

        ctx.save();
        ctx.translate(h.x, h.y);
        ctx.rotate(h.rotation);
        ctx.globalAlpha = themeRef.current === 'dark' ? h.opacity : h.opacity * 0.65;
        ctx.fillStyle = h.color;
        drawHeartPath(ctx, 0, -h.size * 0.5, h.size);
        ctx.fill();
        ctx.restore();
      }

      // Interactive pointer/touch sparkles
      for (let i = sparkles.length - 1; i >= 0; i--) {
        const s = sparkles[i];
        s.life += 1;
        s.x += s.vx;
        s.y += s.vy;
        s.vy += 0.012;

        if (s.life >= s.maxLife) {
          sparkles.splice(i, 1);
          continue;
        }

        const alpha = (1 - s.life / s.maxLife) * 0.85;
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = s.color;
        // 4-point star sparkle
        ctx.beginPath();
        const r = s.size;
        ctx.moveTo(0, -r * 1.6);
        ctx.quadraticCurveTo(r * 0.25, -r * 0.25, r * 1.6, 0);
        ctx.quadraticCurveTo(r * 0.25, r * 0.25, 0, r * 1.6);
        ctx.quadraticCurveTo(-r * 0.25, r * 0.25, -r * 1.6, 0);
        ctx.quadraticCurveTo(-r * 0.25, -r * 0.25, 0, -r * 1.6);
        ctx.fill();
        ctx.restore();
      }

      frameId = window.requestAnimationFrame(render);
    };

    frameId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, [density]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-30 h-full w-full"
    />
  );
};
