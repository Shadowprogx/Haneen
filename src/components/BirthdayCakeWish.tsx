import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Flame, Mic, MicOff, Sparkles, Wind } from 'lucide-react';

interface FireworkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  decay: number;
  drag: number;
  gravity: number;
  isHeart: boolean;
}

const CANDLE_COLORS = [
  { body: '#f472b6', stripe: '#fce7f3', x: 102 },
  { body: '#fbbf24', stripe: '#fef3c7', x: 136 },
  { body: '#ec4899', stripe: '#fbcfe8', x: 170 },
  { body: '#fb923c', stripe: '#ffedd5', x: 204 },
  { body: '#db2777', stripe: '#fce7f3', x: 238 },
];

const FIREWORK_PALETTE = ['#ff66a6', '#ffd166', '#ff9ec7', '#fff0f7', '#f43f8e', '#fde68a', '#fb7185'];

function drawMiniHeart(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(0, r * 0.55);
  ctx.bezierCurveTo(r * 0.25, r * 0.35, r * 0.9, -r * 0.05, r * 0.9, -r * 0.38);
  ctx.bezierCurveTo(r * 0.9, -r * 0.78, r * 0.38, -r * 0.92, 0, -r * 0.48);
  ctx.bezierCurveTo(-r * 0.38, -r * 0.92, -r * 0.9, -r * 0.78, -r * 0.9, -r * 0.38);
  ctx.bezierCurveTo(-r * 0.9, -r * 0.05, -r * 0.25, r * 0.35, 0, r * 0.55);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * Interactive "Make a Wish & Blow Out the Candles" Birthday Cake
 * - Real-time Microphone Breath Detection (Web Audio API AnalyserNode) OR tap/button blow
 * - Flames tilt & flutter dynamically with breath intensity before puffing into silver smoke wisps
 * - Full-screen Rose-Gold & Heart Fireworks celebration when all 5 candles are blown out!
 */
export const BirthdayCakeWish: React.FC = () => {
  const [litCandles, setLitCandles] = useState<boolean[]>([true, true, true, true, true]);
  const [micActive, setMicActive] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [breathLevel, setBreathLevel] = useState(0);
  const [wishMade, setWishMade] = useState(false);
  const [fireworksRunning, setFireworksRunning] = useState(false);

  const fireworksCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const micRafRef = useRef<number>(0);
  const blowAccumulatorRef = useRef<number>(0);
  const litCandlesRef = useRef<boolean[]>(litCandles);
  litCandlesRef.current = litCandles;

  const litCount = litCandles.filter(Boolean).length;

  const stopMicrophone = useCallback(() => {
    window.cancelAnimationFrame(micRafRef.current);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setMicActive(false);
    setBreathLevel(0);
    blowAccumulatorRef.current = 0;
  }, []);

  // Trigger full-screen fireworks whenever the final candle is blown out
  const celebrateWish = useCallback(() => {
    setWishMade(true);
    setFireworksRunning(true);
    stopMicrophone();
  }, [stopMicrophone]);

  const extinguishOneCandle = useCallback(
    (specificIndex?: number) => {
      setLitCandles((prev) => {
        const next = [...prev];
        if (typeof specificIndex === 'number') {
          if (!next[specificIndex]) return prev;
          next[specificIndex] = false;
        } else {
          // Blow out from center outward or random remaining lit candle
          const litIndices = next
            .map((isLit, i) => (isLit ? i : -1))
            .filter((i) => i !== -1);
          if (litIndices.length === 0) return prev;
          const pick = litIndices[Math.floor(Math.random() * litIndices.length)];
          next[pick] = false;
        }
        if (next.every((c) => !c)) {
          window.setTimeout(() => celebrateWish(), 220);
        }
        return next;
      });
    },
    [celebrateWish]
  );

  const handleBlowAllCandles = () => {
    if (litCount === 0) return;
    // Puff candles out in a quick organic wave across the cake
    const remaining = litCandles
      .map((isLit, i) => (isLit ? i : -1))
      .filter((i) => i !== -1);
    setBreathLevel(0.95);
    remaining.forEach((idx, order) => {
      window.setTimeout(() => {
        extinguishOneCandle(idx);
      }, order * 155);
    });
    window.setTimeout(() => {
      setBreathLevel(0);
    }, remaining.length * 165 + 180);
  };

  const handleRelight = () => {
    setLitCandles([true, true, true, true, true]);
    setWishMade(false);
    setBreathLevel(0);
    blowAccumulatorRef.current = 0;
  };

  const handleToggleMic = async () => {
    if (micActive) {
      stopMicrophone();
      return;
    }
    setMicError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setMicError('Tap any candle or press "Blow Out Candles" below.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.65;
      source.connect(analyser);

      streamRef.current = stream;
      audioCtxRef.current = ctx;
      setMicActive(true);

      const data = new Uint8Array(analyser.frequencyBinCount);
      let lastExtinguishTime = 0;

      const listenLoop = (now: number) => {
        analyser.getByteFrequencyData(data);

        // Breath/blowing produces strong broadband air noise across low-mid & high bins
        let sum = 0;
        for (let i = 2; i < 48; i++) {
          sum += data[i];
        }
        const avg = sum / 46;
        const normalized = Math.min(1, Math.max(0, (avg - 24) / 72));
        setBreathLevel(normalized);

        if (normalized > 0.36 && litCandlesRef.current.some(Boolean)) {
          blowAccumulatorRef.current += normalized * 0.095;
          if (blowAccumulatorRef.current >= 0.52 && now - lastExtinguishTime > 260) {
            blowAccumulatorRef.current = 0;
            lastExtinguishTime = now;
            extinguishOneCandle();
          }
        } else {
          blowAccumulatorRef.current = Math.max(0, blowAccumulatorRef.current - 0.03);
        }

        micRafRef.current = window.requestAnimationFrame(listenLoop);
      };

      micRafRef.current = window.requestAnimationFrame(listenLoop);
    } catch {
      setMicError('Mic unavailable — just tap the candles or press "Blow Out Candles"!');
      stopMicrophone();
    }
  };

  // Cleanup mic on unmount
  useEffect(() => {
    return () => {
      stopMicrophone();
    };
  }, [stopMicrophone]);

  // Full-screen Rose-Gold & Heart Fireworks Celebration Canvas
  useEffect(() => {
    if (!fireworksRunning) return;
    const canvas = fireworksCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let cancelled = false;
    let rafId = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
    };
    resize();
    window.addEventListener('resize', resize);

    const particles: FireworkParticle[] = [];

    const spawnBurst = (bx: number, by: number, heartShaped: boolean) => {
      const count = heartShaped ? 56 : 64;
      const baseColor = FIREWORK_PALETTE[Math.floor(Math.random() * FIREWORK_PALETTE.length)];

      for (let i = 0; i < count; i++) {
        let vx = 0;
        let vy = 0;
        if (heartShaped) {
          // Parametric heart firework ring!
          const t = (i / count) * Math.PI * 2;
          const hx = 16 * Math.pow(Math.sin(t), 3);
          const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
          const speedScale = 0.24 + Math.random() * 0.05;
          vx = hx * speedScale;
          vy = hy * speedScale;
        } else {
          const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.22;
          const speed = 2.2 + Math.random() * 5.8;
          vx = Math.cos(angle) * speed;
          vy = Math.sin(angle) * speed;
        }

        particles.push({
          x: bx,
          y: by,
          vx,
          vy,
          size: heartShaped ? 3.2 + Math.random() * 2.2 : 2.1 + Math.random() * 2.8,
          color: Math.random() < 0.65 ? baseColor : FIREWORK_PALETTE[Math.floor(Math.random() * FIREWORK_PALETTE.length)],
          alpha: 1,
          decay: 0.0085 + Math.random() * 0.0075,
          drag: 0.968,
          gravity: 0.055,
          isHeart: heartShaped || Math.random() < 0.22,
        });
      }
    };

    // Choreographed 9-burst romantic firework show over ~5 seconds
    const burstTimers: number[] = [];
    const burstPlan = [
      { delay: 0, rx: 0.5, ry: 0.3, heart: true },
      { delay: 320, rx: 0.25, ry: 0.26, heart: false },
      { delay: 620, rx: 0.76, ry: 0.28, heart: false },
      { delay: 1100, rx: 0.36, ry: 0.22, heart: true },
      { delay: 1550, rx: 0.65, ry: 0.24, heart: true },
      { delay: 2150, rx: 0.5, ry: 0.2, heart: false },
      { delay: 2700, rx: 0.22, ry: 0.34, heart: true },
      { delay: 3200, rx: 0.78, ry: 0.34, heart: true },
      { delay: 3850, rx: 0.5, ry: 0.26, heart: true },
    ];

    burstPlan.forEach((b) => {
      const id = window.setTimeout(() => {
        if (!cancelled) {
          spawnBurst(window.innerWidth * b.rx, window.innerHeight * b.ry, b.heart);
        }
      }, b.delay);
      burstTimers.push(id);
    });

    const startTime = performance.now();

    const animate = (now: number) => {
      if (cancelled) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.vx *= p.drag;
        p.vy = p.vy * p.drag + p.gravity;
        p.x += p.vx;
        p.y += p.vy;
        p.alpha -= p.decay;

        if (p.alpha <= 0.01) {
          particles.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 12;

        if (p.isHeart) {
          drawMiniHeart(ctx, p.x, p.y, p.size * 1.45);
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      if (now - startTime > 6800 && particles.length === 0) {
        setFireworksRunning(false);
        return;
      }

      rafId = window.requestAnimationFrame(animate);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      cancelled = true;
      burstTimers.forEach((id) => window.clearTimeout(id));
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [fireworksRunning]);

  const flameTiltDeg = Math.round(breathLevel * 34);
  const flameScaleY = Math.max(0.55, 1 - breathLevel * 0.36);

  return (
    <>
      {/* Full-screen Fireworks Celebration Layer */}
      {fireworksRunning && (
        <canvas
          ref={fireworksCanvasRef}
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-40 block h-full w-full"
        />
      )}

      <motion.div
        initial={{ opacity: 0, y: 26 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.25 }}
        transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
        className="mx-auto mt-14 max-w-xl px-4 text-center sm:mt-20"
      >
        <div className="relative overflow-hidden rounded-[32px] border border-[#f2c4da] bg-gradient-to-b from-white via-[#fff8fb] to-[#fcebf3] px-6 py-9 shadow-[0_24px_70px_rgba(194,49,107,0.14)] sm:px-10 sm:py-11">
          {/* Subtle ambient warm candlelit radiance behind cake while candles are lit */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-16 h-48 w-64 -translate-x-1/2 rounded-full transition-opacity duration-700"
            style={{
              background:
                'radial-gradient(circle, rgba(254, 215, 102, 0.34) 0%, rgba(244, 114, 182, 0.14) 55%, rgba(255, 255, 255, 0) 76%)',
              opacity: litCount > 0 ? 0.95 : 0.15,
            }}
          />

          <p className="relative text-xs font-semibold tracking-[0.22em] text-[#c82d6f]/85">
            {wishMade ? '✦ Wish Sent to the Stars ✦' : '✦ Make a Birthday Wish ✦'}
          </p>

          <h3 className="font-editorial relative mt-2 text-2xl font-semibold text-[#43152a] sm:text-3xl">
            {wishMade ? 'May Every Dream Come True, Haneen' : 'Blow Out Your Candles'}
          </h3>

          <p className="relative mt-2 text-xs text-[#7c3556]/85 sm:text-sm">
            {wishMade
              ? 'All 5 candles blown out — enjoy the fireworks ✨'
              : micActive
                ? 'Listening... blow softly into your mic right now!'
                : 'Tap any candle, press blow, or blow right into your microphone'}
          </p>

          {/* Bespoke Illustrated Tiered Rose-Cream Birthday Cake with 5 Interactive Candles */}
          <div className="relative mx-auto mt-5 flex justify-center">
            <svg
              viewBox="0 0 340 250"
              className="h-auto w-full max-w-[310px] overflow-visible select-none"
              role="img"
              aria-label={`Birthday cake with ${litCount} lit candles`}
            >
              <defs>
                <linearGradient id="cakePlateGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#f8dce9" />
                  <stop offset="50%" stopColor="#ffffff" />
                  <stop offset="100%" stopColor="#f3c5db" />
                </linearGradient>
                <linearGradient id="cakeTierBottom" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#fbcfe8" />
                  <stop offset="100%" stopColor="#f472b6" />
                </linearGradient>
                <linearGradient id="cakeTierTop" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#fff1f7" />
                  <stop offset="100%" stopColor="#f9a8d4" />
                </linearGradient>
                <linearGradient id="flameOuter" x1="50%" y1="0%" x2="50%" y2="100%">
                  <stop offset="0%" stopColor="#fff9c4" />
                  <stop offset="50%" stopColor="#fbbf24" />
                  <stop offset="100%" stopColor="#f97316" />
                </linearGradient>
                <radialGradient id="flameGlow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#fde047" stopOpacity="0.68" />
                  <stop offset="55%" stopColor="#fb923c" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="#f472b6" stopOpacity="0" />
                </radialGradient>
              </defs>

              {/* Soft shadow beneath cake stand */}
              <ellipse cx="170" cy="233" rx="116" ry="12" fill="#d9387a" fillOpacity="0.14" />

              {/* Porcelain cake plate */}
              <ellipse cx="170" cy="224" rx="112" ry="14" fill="url(#cakePlateGrad)" stroke="#ebb5d0" strokeWidth="1.5" />
              <ellipse cx="170" cy="221" rx="94" ry="9" fill="#fffafd" />

              {/* Bottom Velvet-Rose Cake Tier */}
              <rect x="68" y="160" width="204" height="60" rx="14" fill="url(#cakeTierBottom)" />
              {/* Cream frosting scallop drips on bottom tier */}
              <path
                d="M68 172 Q82 186 96 172 Q110 189 124 172 Q138 184 152 172 Q166 190 180 172 Q194 185 208 172 Q222 188 236 172 Q250 184 272 172 L272 162 Q272 156 260 156 L80 156 Q68 156 68 162 Z"
                fill="#fff9fc"
              />
              {/* Delicate rose-gold pearl beads along bottom tier */}
              {[86, 114, 142, 170, 198, 226, 254].map((px) => (
                <circle key={px} cx={px} cy="204" r="3.4" fill="#fde68a" stroke="#f59e0b" strokeOpacity="0.4" />
              ))}

              {/* Upper Pastel-Blush Cake Tier */}
              <rect x="86" y="112" width="168" height="52" rx="12" fill="url(#cakeTierTop)" />
              {/* Glossy vanilla icing drips on top tier */}
              <path
                d="M86 124 Q98 139 112 124 Q126 142 140 124 Q154 136 168 124 Q182 141 196 124 Q210 137 224 124 Q238 138 254 124 L254 114 Q254 108 242 108 L98 108 Q86 108 86 114 Z"
                fill="#ffffff"
              />
              {/* Tiny golden heart medallion centered on the cake */}
              <path
                d="M170 154 C168 151.5 159 145.5 159 139.5 C159 135.5 162.5 133 166 133 C168 133 169.4 134.1 170 135.7 C170.6 134.1 172 133 174 133 C177.5 133 181 135.5 181 139.5 C181 145.5 172 151.5 170 154 Z"
                fill="#e11d74"
                fillOpacity="0.88"
              />

              {/* 5 Interactive Birthday Candles */}
              {CANDLE_COLORS.map((candle, idx) => {
                const isLit = litCandles[idx];
                return (
                  <g
                    key={idx}
                    onClick={() => isLit && extinguishOneCandle(idx)}
                    className={isLit ? 'cursor-pointer' : ''}
                    role="button"
                    aria-label={isLit ? `Blow out candle ${idx + 1}` : `Candle ${idx + 1} blown out`}
                  >
                    {/* Generous invisible hit area for easy mobile tapping */}
                    <rect x={candle.x - 15} y="30" width="30" height="82" fill="transparent" />

                    {/* Candle wax body */}
                    <rect
                      x={candle.x - 6}
                      y="68"
                      width="12"
                      height="42"
                      rx="4"
                      fill={candle.body}
                    />
                    {/* Diagonal candy stripe */}
                    <path
                      d={`M${candle.x - 6} 78 L${candle.x + 6} 73 M${candle.x - 6} 90 L${candle.x + 6} 85 M${candle.x - 6} 102 L${candle.x + 6} 97`}
                      stroke={candle.stripe}
                      strokeWidth="2.4"
                      strokeLinecap="round"
                    />
                    {/* Wick */}
                    <line
                      x1={candle.x}
                      y1="68"
                      x2={candle.x}
                      y2="61"
                      stroke="#4a192c"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                    />

                    {/* Lit Flame with real-time breath tilt + soft warm glow */}
                    {isLit ? (
                      <g
                        style={{
                          transform: `rotate(${flameTiltDeg}deg) scaleY(${flameScaleY})`,
                          transformOrigin: `${candle.x}px 61px`,
                          transition: 'transform 90ms ease-out',
                        }}
                      >
                        <circle cx={candle.x} cy="48" r="22" fill="url(#flameGlow)" />
                        <g
                          className="animate-flame-flicker"
                          style={{
                            transformOrigin: `${candle.x}px 61px`,
                            animationDelay: `${idx * 0.19}s`,
                          }}
                        >
                          <path
                            d={`M${candle.x} 32 C${candle.x + 9} 44 ${candle.x + 8} 57 ${candle.x} 61 C${candle.x - 8} 57 ${candle.x - 9} 44 ${candle.x} 32 Z`}
                            fill="url(#flameOuter)"
                          />
                          <path
                            d={`M${candle.x} 42 C${candle.x + 4} 49 ${candle.x + 3.5} 56 ${candle.x} 59 C${candle.x - 3.5} 56 ${candle.x - 4} 49 ${candle.x} 42 Z`}
                            fill="#ffffff"
                            fillOpacity="0.92"
                          />
                        </g>
                      </g>
                    ) : (
                      /* Delicate silver smoke curl rising when extinguished */
                      <g className="animate-smoke-rise">
                        <path
                          d={`M${candle.x} 58 Q${candle.x + 5} 49 ${candle.x - 2} 41 Q${candle.x - 7} 34 ${candle.x + 2} 26`}
                          fill="none"
                          stroke="#b898a8"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeOpacity="0.65"
                        />
                        <circle cx={candle.x + 1} cy="22" r="3" fill="#cdb3c0" fillOpacity="0.4" />
                      </g>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Live subtle breath intensity bar ONLY while microphone listening is active */}
          {micActive && litCount > 0 && (
            <div className="mx-auto mt-2 max-w-[200px]">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#f8d7e7]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#ec4899] to-[#f59e0b] transition-all duration-75"
                  style={{ width: `${Math.max(8, Math.round(breathLevel * 100))}%` }}
                />
              </div>
            </div>
          )}

          {micError && (
            <p className="mt-2.5 text-xs font-medium text-[#b82362]">{micError}</p>
          )}

          {/* Clean Interactive Action Controls */}
          <div className="relative mt-6 flex flex-wrap items-center justify-center gap-3">
            {litCount > 0 ? (
              <>
                <button
                  type="button"
                  onClick={handleBlowAllCandles}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-gradient-to-r from-[#d9387a] to-[#ec4899] px-6 py-2.5 text-xs font-semibold text-white shadow-[0_10px_28px_rgba(217,56,122,0.34)] transition-transform hover:scale-[1.03] active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c82d6f]"
                >
                  <Wind className="h-4 w-4" aria-hidden="true" />
                  <span className="whitespace-nowrap">Blow Out Candles</span>
                </button>

                <button
                  type="button"
                  onClick={handleToggleMic}
                  className={`inline-flex min-h-[44px] items-center gap-2 rounded-full border px-5 py-2.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c82d6f] ${
                    micActive
                      ? 'border-[#d9387a] bg-[#fce4ef] text-[#9d2459]'
                      : 'border-[#e9a3c2] bg-white text-[#8c2754] hover:bg-[#fdf2f7]'
                  }`}
                >
                  {micActive ? (
                    <>
                      <MicOff className="h-4 w-4" aria-hidden="true" />
                      <span className="whitespace-nowrap">Stop Mic</span>
                    </>
                  ) : (
                    <>
                      <Mic className="h-4 w-4" aria-hidden="true" />
                      <span className="whitespace-nowrap">Blow with Mic</span>
                    </>
                  )}
                </button>
              </>
            ) : (
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setFireworksRunning(true)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-gradient-to-r from-[#d9387a] to-[#f472b6] px-6 py-2.5 text-xs font-semibold text-white shadow-[0_10px_28px_rgba(217,56,122,0.32)] transition-transform hover:scale-[1.03] active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c82d6f]"
                >
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <span className="whitespace-nowrap">Launch Fireworks Again</span>
                </button>

                <button
                  type="button"
                  onClick={handleRelight}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#e9a3c2] bg-white px-5 py-2.5 text-xs font-semibold text-[#8c2754] transition-colors hover:bg-[#fdf2f7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c82d6f]"
                >
                  <Flame className="h-4 w-4" aria-hidden="true" />
                  <span className="whitespace-nowrap">Relight Candles</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </motion.div>
    </>
  );
};
