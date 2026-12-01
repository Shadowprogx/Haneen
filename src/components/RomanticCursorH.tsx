import React, { useEffect, useRef } from 'react';

interface HeartDrop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  size: number;
  rotation: number;
  rotSpeed: number;
  life: number;
  maxLife: number;
  color: string;
}

function drawDropHeart(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  ctx.beginPath();
  const top = size * 0.3;
  ctx.moveTo(x, y + top);
  ctx.bezierCurveTo(x, y, x - size / 2, y, x - size / 2, y + top);
  ctx.bezierCurveTo(x - size / 2, y + (size + top) / 2, x, y + (size + top) / 1.12, x, y + size);
  ctx.bezierCurveTo(x, y + (size + top) / 1.12, x + size / 2, y + (size + top) / 2, x + size / 2, y + top);
  ctx.bezierCurveTo(x + size / 2, y, x, y, x, y + top);
  ctx.closePath();
}

/**
 * Custom Romantic "H" Mouse Cursor that drips glowing pink/crimson hearts as it moves.
 * Active on desktop fine-pointer devices; on touch devices, tapping still drops gentle heart droplets.
 */
export const RomanticCursorH: React.FC = () => {
  const cursorRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isFinePointer =
      typeof window !== 'undefined' && window.matchMedia('(pointer: fine)').matches;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const colors = ['#ff4d9a', '#ec4899', '#ff85c0', '#f43f5e', '#fbcfe8'];
    const drops: HeartDrop[] = [];
    let lastDropTime = 0;
    let lastX = -100;
    let lastY = -100;
    let isPressed = false;
    let visible = false;

    const spawnDrops = (x: number, y: number, count: number, burst = false) => {
      if (prefersReduced) return;
      for (let i = 0; i < count; i++) {
        if (drops.length > 90) drops.shift();
        drops.push({
          x: x + (Math.random() - 0.5) * (burst ? 14 : 8),
          y: y + (burst ? 4 : 12),
          vx: (Math.random() - 0.5) * (burst ? 2.6 : 0.85),
          vy: burst ? -1.4 + Math.random() * 2.2 : 0.55 + Math.random() * 0.95,
          gravity: 0.055 + Math.random() * 0.03,
          size: (burst ? 8 : 6.5) + Math.random() * 6.5,
          rotation: (Math.random() - 0.5) * 0.55,
          rotSpeed: (Math.random() - 0.5) * 0.04,
          life: 0,
          maxLife: 42 + Math.random() * 26,
          color: colors[Math.floor(Math.random() * colors.length)],
        });
      }
    };

    const updateCursorEl = (x: number, y: number) => {
      const el = cursorRef.current;
      if (!el || !isFinePointer) return;
      el.style.opacity = visible ? '1' : '0';
      el.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${isPressed ? 0.86 : 1})`;
    };

    const onPointerMove = (e: PointerEvent) => {
      const x = e.clientX;
      const y = e.clientY;
      visible = true;
      updateCursorEl(x, y);

      const now = performance.now();
      const dist = Math.hypot(x - lastX, y - lastY);
      if (now - lastDropTime > 38 && dist > 9) {
        lastDropTime = now;
        lastX = x;
        lastY = y;
        spawnDrops(x + 8, y + 10, 1, false);
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      isPressed = true;
      visible = true;
      updateCursorEl(e.clientX, e.clientY);
      spawnDrops(e.clientX + 6, e.clientY + 8, 7, true);
    };

    const onPointerUp = (e: PointerEvent) => {
      isPressed = false;
      updateCursorEl(e.clientX, e.clientY);
    };

    const onPointerLeave = () => {
      visible = false;
      const el = cursorRef.current;
      if (el) el.style.opacity = '0';
    };

    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    document.addEventListener('pointerleave', onPointerLeave, { passive: true });

    let frameId = 0;
    const render = () => {
      ctx.clearRect(0, 0, width, height);

      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i];
        d.life += 1;
        if (d.life >= d.maxLife) {
          drops.splice(i, 1);
          continue;
        }
        d.vy += d.gravity;
        d.x += d.vx + Math.sin(d.life * 0.14) * 0.18;
        d.y += d.vy;
        d.rotation += d.rotSpeed;

        const progress = d.life / d.maxLife;
        const alpha = (1 - progress * progress) * 0.92;
        const curSize = d.size * (1 - progress * 0.32);

        ctx.save();
        ctx.translate(d.x, d.y);
        ctx.rotate(d.rotation);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = d.color;
        drawDropHeart(ctx, 0, -curSize * 0.5, curSize);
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
      window.removeEventListener('pointerup', onPointerUp);
      document.removeEventListener('pointerleave', onPointerLeave);
    };
  }, []);

  return (
    <>
      {/* Dripping heart trail canvas above every scene */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[9998] h-full w-full"
      />

      {/* Luminous Rose-Gold Calligraphic "H" Mouse Pointer (desktop fine pointers only) */}
      <div
        ref={cursorRef}
        aria-hidden="true"
        className="romantic-h-cursor pointer-events-none fixed left-0 top-0 z-[9999] hidden -translate-x-1 -translate-y-1 opacity-0 transition-[opacity] duration-150 will-change-transform"
      >
        <div className="relative flex items-center justify-center">
          {/* Soft glowing pink halo behind the H */}
          <span
            className="absolute -inset-2 rounded-full opacity-75 blur-[6px]"
            style={{
              background:
                'radial-gradient(circle, rgba(244,114,182,0.85) 0%, rgba(236,72,153,0) 70%)',
            }}
          />
          {/* Crisp sculpted "H" pointer badge with tiny heart jewel accent */}
          <svg
            width="30"
            height="32"
            viewBox="0 0 30 32"
            fill="none"
            className="relative drop-shadow-[0_2px_6px_rgba(157,23,77,0.65)]"
          >
            <defs>
              <linearGradient id="cursorHGrad" x1="2" y1="2" x2="26" y2="28" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#fff5fa" />
                <stop offset="48%" stopColor="#ff85c0" />
                <stop offset="100%" stopColor="#db2777" />
              </linearGradient>
            </defs>
            {/* Elegant Serif "H" letterform */}
            <text
              x="3"
              y="24"
              fill="url(#cursorHGrad)"
              stroke="#500724"
              strokeWidth="1.2"
              paintOrder="stroke"
              style={{
                fontFamily: '"Cormorant Garamond", Georgia, serif',
                fontWeight: 700,
                fontSize: '27px',
              }}
            >
              H
            </text>
            {/* Tiny hanging pink heart droplet right beneath the crossbar of H */}
            <path
              d="M23.5 28.5 C23.1 28.1 20 26.2 20 24.3 C20 23.2 20.9 22.5 21.8 22.5 C22.5 22.5 23.1 22.9 23.5 23.5 C23.9 22.9 24.5 22.5 25.2 22.5 C26.1 22.5 27 23.2 27 24.3 C27 26.2 23.9 28.1 23.5 28.5 Z"
              fill="#ff4d9a"
              stroke="#fff5fa"
              strokeWidth="0.7"
            />
          </svg>
        </div>
      </div>
    </>
  );
};
