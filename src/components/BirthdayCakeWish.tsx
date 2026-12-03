import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Flame, Mic, MicOff, Send, Sparkles, Wind } from 'lucide-react';

interface FireworkRocket {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  color: string;
  heartShaped: boolean;
  trail: { x: number; y: number }[];
}

interface FireworkParticle {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  decay: number;
  drag: number;
  gravity: number;
  twinklePhase: number;
  isHeart: boolean;
}

interface FloatingLantern {
  id: number;
  wish: string;
  xPercent: number;
  swayDir: number;
  durationSec: number;
}

const CANDLE_SPECS = [
  { bodyA: '#f9a8d4', bodyB: '#db2777', stripe: '#fff5fa', x: 100, height: 42 },
  { bodyA: '#fde68a', bodyB: '#d97706', stripe: '#fffbeb', x: 135, height: 46 },
  { bodyA: '#f472b6', bodyB: '#be185d', stripe: '#fff0f7', x: 170, height: 50 },
  { bodyA: '#fdba74', bodyB: '#ea580c', stripe: '#fff7ed', x: 205, height: 46 },
  { bodyA: '#f472b6', bodyB: '#9d174d', stripe: '#fce7f3', x: 240, height: 42 },
];

const QUICK_WISHES = [
  'Endless happiness ✨',
  'All my dreams come true 🌙',
  'Always keep smiling ❤️',
];

const FIREWORK_PALETTE = ['#ff5fa2', '#ffd166', '#ff9ec7', '#fff5fa', '#f43f8e', '#fde68a', '#fb7185'];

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
 * Interactive Luxury Birthday Cake & Wish Sky Lanterns:
 * 1. Photorealistic tiered rose-velvet bakery cake with glossy icing drips, piped rosettes,
 *    fresh glazed strawberries, porcelain pedestal stand, and live candlelight reflection.
 * 2. 5 multi-layered realistic flames (blue oxygen base -> white core -> amber tip) that bend
 *    in real time to microphone breath or taps, puffing out into glowing embers & swirling smoke.
 * 3. Real shooting-rocket fireworks arcing skyward before bursting into heart & willow showers.
 * 4. Interactive "Release a Glowing Birthday Sky Lantern" where Haneen sends her own glowing
 *    candlelit lantern floating gently upward across the screen!
 */
export const BirthdayCakeWish: React.FC = () => {
  const [litCandles, setLitCandles] = useState<boolean[]>([true, true, true, true, true]);
  const [extinguishedAt, setExtinguishedAt] = useState<number[]>([0, 0, 0, 0, 0]);
  const [micActive, setMicActive] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [breathLevel, setBreathLevel] = useState(0);
  const [wishMade, setWishMade] = useState(false);
  const [fireworksRunning, setFireworksRunning] = useState(false);
  const [fireworkTriggerCount, setFireworkTriggerCount] = useState(0);

  // Interactive Glowing Sky Lanterns
  const [wishText, setWishText] = useState('');
  const [lanterns, setLanterns] = useState<FloatingLantern[]>([]);
  const lanternIdRef = useRef(1);

  const fireworksCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const micRafRef = useRef<number>(0);
  const blowAccumulatorRef = useRef<number>(0);
  const litCandlesRef = useRef<boolean[]>(litCandles);
  litCandlesRef.current = litCandles;

  const litCount = litCandles.filter(Boolean).length;
  const lightRatio = litCount / CANDLE_SPECS.length;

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

  const launchFireworks = useCallback(() => {
    setFireworksRunning(true);
    setFireworkTriggerCount((c) => c + 1);
  }, []);

  const celebrateWish = useCallback(() => {
    setWishMade(true);
    launchFireworks();
    stopMicrophone();
  }, [launchFireworks, stopMicrophone]);

  const extinguishOneCandle = useCallback(
    (specificIndex?: number) => {
      const nowStamp = Date.now();
      setLitCandles((prev) => {
        const next = [...prev];
        let targetIdx = -1;
        if (typeof specificIndex === 'number') {
          if (!next[specificIndex]) return prev;
          targetIdx = specificIndex;
        } else {
          const litIndices = next
            .map((isLit, i) => (isLit ? i : -1))
            .filter((i) => i !== -1);
          if (litIndices.length === 0) return prev;
          targetIdx = litIndices[Math.floor(Math.random() * litIndices.length)];
        }
        next[targetIdx] = false;
        setExtinguishedAt((stamps) => {
          const copy = [...stamps];
          copy[targetIdx] = nowStamp;
          return copy;
        });

        if (next.every((c) => !c)) {
          window.setTimeout(() => celebrateWish(), 240);
        }
        return next;
      });
    },
    [celebrateWish]
  );

  const handleBlowAllCandles = () => {
    if (litCount === 0) return;
    const remaining = litCandles
      .map((isLit, i) => (isLit ? i : -1))
      .filter((i) => i !== -1);
    setBreathLevel(0.95);
    remaining.forEach((idx, order) => {
      window.setTimeout(() => {
        extinguishOneCandle(idx);
      }, order * 150);
    });
    window.setTimeout(() => {
      setBreathLevel(0);
    }, remaining.length * 160 + 180);
  };

  const handleRelight = () => {
    setLitCandles([true, true, true, true, true]);
    setExtinguishedAt([0, 0, 0, 0, 0]);
    setWishMade(false);
    setBreathLevel(0);
    blowAccumulatorRef.current = 0;
  };

  const releaseLantern = (customWish?: string) => {
    const label = (customWish ?? wishText).trim() || 'Happy Birthday Haneen ✨';
    const id = lanternIdRef.current++;
    const xPercent = 14 + Math.random() * 72;
    const swayDir = Math.random() < 0.5 ? -1 : 1;
    const durationSec = 9.5 + Math.random() * 3.5;

    setLanterns((prev) => [...prev.slice(-7), { id, wish: label, xPercent, swayDir, durationSec }]);
    if (!customWish) {
      setWishText('');
    }
    window.setTimeout(() => {
      setLanterns((prev) => prev.filter((l) => l.id !== id));
    }, Math.ceil((durationSec + 0.4) * 1000));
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
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.62;
      source.connect(analyser);

      streamRef.current = stream;
      audioCtxRef.current = ctx;
      setMicActive(true);

      const data = new Uint8Array(analyser.frequencyBinCount);
      let lastExtinguishTime = 0;

      const listenLoop = (now: number) => {
        analyser.getByteFrequencyData(data);

        let sum = 0;
        for (let i = 2; i < 48; i++) {
          sum += data[i];
        }
        const avg = sum / 46;
        const normalized = Math.min(1, Math.max(0, (avg - 22) / 70));
        setBreathLevel(normalized);

        if (normalized > 0.34 && litCandlesRef.current.some(Boolean)) {
          blowAccumulatorRef.current += normalized * 0.098;
          if (blowAccumulatorRef.current >= 0.5 && now - lastExtinguishTime > 250) {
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

  useEffect(() => {
    return () => {
      stopMicrophone();
    };
  }, [stopMicrophone]);

  // Realistic Shooting-Rocket & Willow/Heart Burst Fireworks Canvas
  useEffect(() => {
    if (!fireworksRunning || fireworkTriggerCount === 0) return;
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

    const rockets: FireworkRocket[] = [];
    const particles: FireworkParticle[] = [];

    const spawnBurst = (bx: number, by: number, baseColor: string, heartShaped: boolean) => {
      const count = heartShaped ? 64 : 76;
      for (let i = 0; i < count; i++) {
        let vx = 0;
        let vy = 0;
        if (heartShaped) {
          const t = (i / count) * Math.PI * 2;
          const hx = 16 * Math.pow(Math.sin(t), 3);
          const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
          const speedScale = 0.25 + Math.random() * 0.055;
          vx = hx * speedScale;
          vy = hy * speedScale;
        } else {
          const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.24;
          const speed = 2.0 + Math.random() * 6.4;
          vx = Math.cos(angle) * speed;
          vy = Math.sin(angle) * speed;
        }

        particles.push({
          x: bx,
          y: by,
          prevX: bx,
          prevY: by,
          vx,
          vy,
          size: heartShaped ? 2.8 + Math.random() * 2.2 : 1.9 + Math.random() * 2.6,
          color:
            Math.random() < 0.65
              ? baseColor
              : FIREWORK_PALETTE[Math.floor(Math.random() * FIREWORK_PALETTE.length)],
          alpha: 1,
          decay: 0.0078 + Math.random() * 0.007,
          drag: 0.966,
          gravity: 0.062,
          twinklePhase: Math.random() * Math.PI * 2,
          isHeart: heartShaped || Math.random() < 0.18,
        });
      }
    };

    const launchRocket = (rx: number, ry: number, heartShaped: boolean) => {
      const startX = window.innerWidth * (rx + (Math.random() - 0.5) * 0.12);
      const targetX = window.innerWidth * rx;
      const targetY = window.innerHeight * ry;
      const startY = window.innerHeight + 16;
      const frames = 34;
      rockets.push({
        x: startX,
        y: startY,
        vx: (targetX - startX) / frames,
        vy: (targetY - startY) / frames - 1.35,
        targetY,
        color: FIREWORK_PALETTE[Math.floor(Math.random() * FIREWORK_PALETTE.length)],
        heartShaped,
        trail: [],
      });
    };

    const burstTimers: number[] = [];
    const plan = [
      { delay: 0, rx: 0.5, ry: 0.26, heart: true },
      { delay: 260, rx: 0.24, ry: 0.24, heart: false },
      { delay: 540, rx: 0.76, ry: 0.25, heart: false },
      { delay: 1050, rx: 0.36, ry: 0.2, heart: true },
      { delay: 1500, rx: 0.65, ry: 0.22, heart: true },
      { delay: 2050, rx: 0.5, ry: 0.18, heart: false },
      { delay: 2650, rx: 0.22, ry: 0.3, heart: true },
      { delay: 3150, rx: 0.78, ry: 0.3, heart: true },
      { delay: 3750, rx: 0.5, ry: 0.24, heart: true },
    ];

    plan.forEach((b) => {
      const id = window.setTimeout(() => {
        if (!cancelled) launchRocket(b.rx, b.ry, b.heart);
      }, b.delay);
      burstTimers.push(id);
    });

    const startTime = performance.now();

    const animate = (now: number) => {
      if (cancelled) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      // 1. Update & draw ascending glowing comet rockets
      for (let i = rockets.length - 1; i >= 0; i--) {
        const rk = rockets[i];
        rk.trail.push({ x: rk.x, y: rk.y });
        if (rk.trail.length > 10) rk.trail.shift();

        rk.x += rk.vx;
        rk.y += rk.vy;
        rk.vy += 0.085;

        // Draw luminous golden comet tail
        for (let t = 1; t < rk.trail.length; t++) {
          const p0 = rk.trail[t - 1];
          const p1 = rk.trail[t];
          ctx.save();
          ctx.strokeStyle = '#fde68a';
          ctx.globalAlpha = (t / rk.trail.length) * 0.78;
          ctx.lineWidth = (t / rk.trail.length) * 3.2;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
          ctx.restore();
        }

        // Rocket head spark
        ctx.save();
        ctx.fillStyle = '#ffffff';
        ctx.shadowColor = '#ffd166';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(rk.x, rk.y, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        if (rk.y <= rk.targetY || rk.vy >= -0.4) {
          spawnBurst(rk.x, rk.y, rk.color, rk.heartShaped);
          rockets.splice(i, 1);
        }
      }

      // 2. Update & draw cascading weeping-willow streaks + heart embers
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.prevX = p.x;
        p.prevY = p.y;
        p.vx *= p.drag;
        p.vy = p.vy * p.drag + p.gravity;
        p.x += p.vx;
        p.y += p.vy;
        p.alpha -= p.decay;
        p.twinklePhase += 0.32;

        if (p.alpha <= 0.01) {
          particles.splice(i, 1);
          continue;
        }

        const strobe = p.alpha < 0.35 ? 0.55 + 0.45 * Math.sin(p.twinklePhase) : 1;
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha * strobe);
        ctx.fillStyle = p.color;
        ctx.strokeStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 12;

        if (p.isHeart) {
          drawMiniHeart(ctx, p.x, p.y, p.size * 1.48);
        } else {
          // Realistic spark streak trail
          ctx.lineWidth = p.size * 0.95;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p.prevX, p.prevY);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
        }
        ctx.restore();
      }

      if (now - startTime > 7600 && rockets.length === 0 && particles.length === 0) {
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
  }, [fireworksRunning, fireworkTriggerCount]);

  const flameTiltDeg = Math.round(breathLevel * 38);
  const flameScaleY = Math.max(0.5, 1 - breathLevel * 0.4);

  return (
    <>
      {/* Full-screen Shooting-Rocket Fireworks Layer */}
      {fireworksRunning && (
        <canvas
          ref={fireworksCanvasRef}
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-40 block h-full w-full"
        />
      )}

      {/* Floating Glowing Birthday Sky Lanterns Drifting Upward Across the Screen */}
      {lanterns.length > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-40 overflow-hidden"
        >
          {lanterns.map((lantern) => (
            <motion.div
              key={lantern.id}
              initial={{
                left: `${lantern.xPercent}%`,
                bottom: '-140px',
                opacity: 0,
                scale: 0.72,
                x: 0,
              }}
              animate={{
                bottom: '112vh',
                opacity: [0, 1, 1, 0.92, 0],
                scale: [0.76, 1.02, 0.96, 0.78],
                x: [0, lantern.swayDir * 32, lantern.swayDir * -18, lantern.swayDir * 24],
              }}
              transition={{
                duration: lantern.durationSec,
                ease: 'easeOut',
              }}
              className="fixed -translate-x-1/2"
            >
              <div className="flex flex-col items-center">
                {/* Realistic warm paper sky lantern with glowing candle core */}
                <div className="relative flex flex-col items-center">
                  <div
                    className="absolute -inset-6 rounded-full opacity-75 blur-xl"
                    style={{
                      background:
                        'radial-gradient(circle, rgba(254, 215, 102, 0.78) 0%, rgba(244, 114, 182, 0.35) 55%, rgba(255,255,255,0) 75%)',
                    }}
                  />
                  <svg width="78" height="96" viewBox="0 0 78 96" className="relative drop-shadow-[0_10px_24px_rgba(245,158,11,0.45)]">
                    <defs>
                      <radialGradient id={`lanternGlow-${lantern.id}`} cx="50%" cy="76%" r="65%">
                        <stop offset="0%" stopColor="#fffbeb" />
                        <stop offset="35%" stopColor="#fde68a" />
                        <stop offset="72%" stopColor="#fb923c" />
                        <stop offset="100%" stopColor="#ec4899" />
                      </radialGradient>
                    </defs>
                    {/* Translucent silk-paper lantern dome */}
                    <path
                      d="M18 14 Q39 2 60 14 L67 56 Q68 74 52 80 L26 80 Q10 74 11 56 Z"
                      fill={`url(#lanternGlow-${lantern.id})`}
                      stroke="#fcd34d"
                      strokeOpacity="0.55"
                      strokeWidth="1.2"
                    />
                    {/* Paper rib seams for lifelike lantern structure */}
                    <path
                      d="M39 7 L39 80 M24 12 Q20 46 28 80 M54 12 Q58 46 50 80"
                      stroke="#b45309"
                      strokeOpacity="0.24"
                      strokeWidth="1"
                      fill="none"
                    />
                    {/* Bamboo rim & burning fuel cell glow */}
                    <ellipse cx="39" cy="80" rx="14" ry="3.6" fill="#7c2d12" fillOpacity="0.72" />
                    <ellipse cx="39" cy="79" rx="7" ry="4.5" fill="#fffbeb" className="animate-flame-flicker" />
                  </svg>
                </div>

                {/* Wish ribbon floating softly underneath the lantern */}
                <p
                  dir="auto"
                  className="mt-1 max-w-[190px] rounded-full border border-[#fde68a]/80 bg-[#3a0f25]/82 px-3.5 py-1 text-center text-[11px] font-medium text-[#fff4d6] shadow-lg"
                >
                  {lantern.wish}
                </p>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      <motion.div
        initial={{ opacity: 0, y: 26 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
        className="mx-auto mt-14 max-w-xl px-4 text-center sm:mt-20"
      >
        <div className="relative overflow-hidden rounded-[32px] border border-[#f2c4da] bg-gradient-to-b from-white via-[#fff8fb] to-[#fcebf3] px-6 py-9 shadow-[0_24px_70px_rgba(194,49,107,0.14)] sm:px-10 sm:py-11">
          {/* Dynamic warm candlelight ambiance that dims realistically as each candle is blown out */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-14 h-56 w-72 -translate-x-1/2 rounded-full transition-opacity duration-500"
            style={{
              background:
                'radial-gradient(circle, rgba(254, 215, 102, 0.42) 0%, rgba(251, 146, 60, 0.16) 45%, rgba(244, 114, 182, 0.08) 68%, rgba(255, 255, 255, 0) 80%)',
              opacity: 0.12 + lightRatio * 0.88,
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
              ? 'All 5 candles blown out — now release a glowing wish lantern into the sky ✨'
              : micActive
                ? 'Listening... blow softly into your mic right now!'
                : 'Tap any candle, press blow, or blow right into your microphone'}
          </p>

          {/* Photorealistic Tiered Velvet-Rose Bakery Cake with Glazed Strawberries, Buttercream & 5 Candles */}
          <div className="relative mx-auto mt-5 flex justify-center">
            <svg
              viewBox="0 0 340 264"
              className="h-auto w-full max-w-[325px] overflow-visible select-none"
              role="img"
              aria-label={`Birthday cake with ${litCount} lit candles`}
            >
              <defs>
                <linearGradient id="pedestalGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#efd0e0" />
                  <stop offset="32%" stopColor="#ffffff" />
                  <stop offset="68%" stopColor="#fff8fb" />
                  <stop offset="100%" stopColor="#e5b8ce" />
                </linearGradient>
                <linearGradient id="cakeTierBottom3D" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#e879ae" />
                  <stop offset="22%" stopColor="#f9a8d4" />
                  <stop offset="52%" stopColor="#fbcfe8" />
                  <stop offset="82%" stopColor="#f472b6" />
                  <stop offset="100%" stopColor="#d9468f" />
                </linearGradient>
                <linearGradient id="cakeTierTop3D" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#f7a1cc" />
                  <stop offset="25%" stopColor="#ffd9ec" />
                  <stop offset="55%" stopColor="#fff2f8" />
                  <stop offset="84%" stopColor="#f9a8d4" />
                  <stop offset="100%" stopColor="#e668a7" />
                </linearGradient>
                <linearGradient id="frostingSheen" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#ffffff" />
                  <stop offset="65%" stopColor="#fff5fa" />
                  <stop offset="100%" stopColor="#f8d7e8" />
                </linearGradient>
                <radialGradient id="strawberryGrad" cx="35%" cy="30%" r="70%">
                  <stop offset="0%" stopColor="#ff6b8b" />
                  <stop offset="55%" stopColor="#e11d48" />
                  <stop offset="100%" stopColor="#881337" />
                </radialGradient>
                <linearGradient id="flameRealistic" x1="50%" y1="0%" x2="50%" y2="100%">
                  <stop offset="0%" stopColor="#fffbeb" />
                  <stop offset="36%" stopColor="#fde047" />
                  <stop offset="74%" stopColor="#fb923c" />
                  <stop offset="92%" stopColor="#ef4444" />
                  <stop offset="100%" stopColor="#3b82f6" />
                </linearGradient>
                <radialGradient id="flameHaloRealistic" cx="50%" cy="52%" r="50%">
                  <stop offset="0%" stopColor="#fef08a" stopOpacity="0.82" />
                  <stop offset="45%" stopColor="#fb923c" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#f472b6" stopOpacity="0" />
                </radialGradient>
                <radialGradient id="frostingCandleBounce" cx="50%" cy="0%" r="75%">
                  <stop offset="0%" stopColor="#fde047" stopOpacity={0.34 * lightRatio} />
                  <stop offset="60%" stopColor="#fb923c" stopOpacity={0.1 * lightRatio} />
                  <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
                </radialGradient>
                {CANDLE_SPECS.map((candle, idx) => (
                  <linearGradient key={idx} id={`candleCyl-${idx}`} x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor={candle.bodyB} />
                    <stop offset="32%" stopColor={candle.bodyA} />
                    <stop offset="68%" stopColor={candle.bodyA} />
                    <stop offset="100%" stopColor={candle.bodyB} />
                  </linearGradient>
                ))}
              </defs>

              {/* Soft grounded shadow beneath porcelain pedestal */}
              <ellipse cx="170" cy="252" rx="92" ry="9" fill="#9d174d" fillOpacity="0.16" />

              {/* Sculpted Porcelain Cake Pedestal Stand */}
              <ellipse cx="170" cy="248" rx="60" ry="8" fill="url(#pedestalGrad)" stroke="#e7bdd2" strokeWidth="1" />
              <path d="M150 227 C153 236 146 243 136 247 L204 247 C194 243 187 236 190 227 Z" fill="url(#pedestalGrad)" />
              <ellipse cx="170" cy="224" rx="116" ry="15" fill="url(#pedestalGrad)" stroke="#e9bcd2" strokeWidth="1.5" />
              <ellipse cx="170" cy="221" rx="102" ry="10.5" fill="#fffafd" />

              {/* Bottom 3D-Shaded Velvet-Rose Cake Tier */}
              <path
                d="M66 164 L66 212 C66 222 274 222 274 212 L274 164 Z"
                fill="url(#cakeTierBottom3D)"
              />
              {/* Bottom tier piped buttercream pearl border */}
              {[76, 94, 112, 130, 148, 166, 184, 202, 220, 238, 256, 266].map((rx, i) => (
                <ellipse
                  key={rx}
                  cx={rx}
                  cy={215 + Math.sin((i / 11) * Math.PI) * 5.5}
                  rx="8.5"
                  ry="5.5"
                  fill="#fff8fb"
                  stroke="#f4c7dc"
                  strokeWidth="0.9"
                />
              ))}

              {/* Glossy vanilla icing drip glaze cascading down bottom tier */}
              <path
                d="M66 166 C66 158 274 158 274 166 L274 176 Q262 192 252 175 Q240 198 228 176 Q214 191 200 176 Q186 200 172 176 Q158 193 144 176 Q130 197 116 176 Q102 190 88 176 Q76 193 66 176 Z"
                fill="url(#frostingSheen)"
              />
              {/* Gold sugar pearls nestled on the bottom tier */}
              {[92, 124, 156, 188, 220, 250].map((px) => (
                <g key={px}>
                  <circle cx={px} cy="201" r="3.4" fill="#fbbf24" />
                  <circle cx={px - 1} cy="200" r="1.2" fill="#fffbeb" />
                </g>
              ))}

              {/* Upper 3D-Shaded Blush-Cream Cake Tier */}
              <path
                d="M84 114 L84 161 C84 170 256 170 256 161 L256 114 Z"
                fill="url(#cakeTierTop3D)"
              />
              {/* Top flat oval surface of upper tier */}
              <ellipse cx="170" cy="114" rx="86" ry="13" fill="#fff9fc" stroke="#f6cde0" strokeWidth="1" />
              {/* Glossy vanilla icing drips on upper tier */}
              <path
                d="M84 114 C84 122 256 122 256 114 L256 127 Q245 144 234 127 Q221 149 208 128 Q195 142 182 128 Q170 148 158 128 Q145 143 132 128 Q119 147 106 127 Q94 140 84 126 Z"
                fill="url(#frostingSheen)"
              />

              {/* Live Warm Candlelight Glow Reflecting Off Top Frosting */}
              <ellipse cx="170" cy="115" rx="84" ry="13" fill="url(#frostingCandleBounce)" />

              {/* Fresh Glazed Strawberries perched realistically on the frosting edges */}
              {[
                { x: 96, y: 112, tilt: -14 },
                { x: 244, y: 112, tilt: 14 },
                { x: 78, y: 162, tilt: -10 },
                { x: 262, y: 162, tilt: 10 },
              ].map((sb, i) => (
                <g key={i} transform={`translate(${sb.x}, ${sb.y}) rotate(${sb.tilt})`}>
                  <path
                    d="M0 -9 C7 -9 9 -1 5 6 C2 10 -2 10 -5 6 C-9 -1 -7 -9 0 -9 Z"
                    fill="url(#strawberryGrad)"
                  />
                  {/* Glossy glaze highlight + golden seeds */}
                  <ellipse cx="-2.4" cy="-3.5" rx="1.6" ry="3.2" fill="#ffffff" fillOpacity="0.45" transform="rotate(-18 -2.4 -3.5)" />
                  <circle cx="2" cy="-2" r="0.7" fill="#fde68a" />
                  <circle cx="-1" cy="2" r="0.7" fill="#fde68a" />
                  <circle cx="2.5" cy="3" r="0.7" fill="#fde68a" />
                  {/* Crisp green strawberry calyx leaf */}
                  <path d="M-5 -8 Q0 -5 5 -8 Q2 -11 0 -13 Q-2 -11 -5 -8 Z" fill="#16a34a" />
                </g>
              ))}

              {/* Subtle embossed ruby heart medallion centered on upper tier */}
              <path
                d="M170 156 C168 153.5 160 147.8 160 142 C160 138.2 163.2 135.8 166.4 135.8 C168.2 135.8 169.4 136.8 170 138.3 C170.6 136.8 171.8 135.8 173.6 135.8 C176.8 135.8 180 138.2 180 142 C180 147.8 172 153.5 170 156 Z"
                fill="#e11d74"
                fillOpacity="0.9"
              />
              <ellipse cx="166" cy="140.5" rx="2.2" ry="1.2" fill="#ffffff" fillOpacity="0.55" transform="rotate(-24 166 140.5)" />

              {/* 5 Cylindrical 3D-Shaded Interactive Birthday Candles */}
              {CANDLE_SPECS.map((candle, idx) => {
                const isLit = litCandles[idx];
                const topY = 112 - candle.height;
                const wickTopY = topY - 7;
                const justBlown = extinguishedAt[idx] > 0;
                return (
                  <g
                    key={idx}
                    onClick={() => isLit && extinguishOneCandle(idx)}
                    className={isLit ? 'cursor-pointer' : ''}
                    role="button"
                    aria-label={isLit ? `Blow out candle ${idx + 1}` : `Candle ${idx + 1} blown out`}
                  >
                    {/* Generous tap target */}
                    <rect x={candle.x - 16} y={topY - 38} width="32" height={candle.height + 42} fill="transparent" />

                    {/* Tiny melted wax pool anchoring candle onto frosting */}
                    <ellipse cx={candle.x} cy="112" rx="8.5" ry="2.8" fill={candle.stripe} fillOpacity="0.9" />

                    {/* Cylindrical candle body */}
                    <rect
                      x={candle.x - 6}
                      y={topY}
                      width="12"
                      height={candle.height}
                      rx="3.5"
                      fill={`url(#candleCyl-${idx})`}
                    />
                    {/* Spiral candy stripes */}
                    <path
                      d={`M${candle.x - 6} ${topY + 10} L${candle.x + 6} ${topY + 5} M${candle.x - 6} ${topY + 22} L${candle.x + 6} ${topY + 17} M${candle.x - 6} ${topY + 34} L${candle.x + 6} ${topY + 29}`}
                      stroke={candle.stripe}
                      strokeOpacity="0.88"
                      strokeWidth="2.3"
                      strokeLinecap="round"
                    />
                    {/* Melted wax drip bead sliding down candle lip */}
                    <path
                      d={`M${candle.x + 2} ${topY + 1} C${candle.x + 5.5} ${topY + 3} ${candle.x + 5} ${topY + 11} ${candle.x + 3.2} ${topY + 11} C${candle.x + 1.5} ${topY + 11} ${candle.x + 1.5} ${topY + 5} ${candle.x + 2} ${topY + 1} Z`}
                      fill={candle.stripe}
                      fillOpacity="0.85"
                    />
                    {/* Braided cotton wick */}
                    <line
                      x1={candle.x}
                      y1={topY}
                      x2={candle.x}
                      y2={wickTopY}
                      stroke="#3b1526"
                      strokeWidth="1.9"
                      strokeLinecap="round"
                    />

                    {/* Realistic Multi-Layered Candle Flame OR Glowing Ember + Swirling Smoke */}
                    {isLit ? (
                      <g
                        style={{
                          transform: `rotate(${flameTiltDeg}deg) scaleY(${flameScaleY})`,
                          transformOrigin: `${candle.x}px ${wickTopY}px`,
                          transition: 'transform 85ms ease-out',
                        }}
                      >
                        <circle cx={candle.x} cy={wickTopY - 14} r="24" fill="url(#flameHaloRealistic)" />
                        <g
                          className="animate-flame-flicker"
                          style={{
                            transformOrigin: `${candle.x}px ${wickTopY}px`,
                            animationDelay: `${idx * 0.21}s`,
                          }}
                        >
                          {/* Outer golden-orange teardrop flame with real blue oxygen base */}
                          <path
                            d={`M${candle.x} ${wickTopY - 30} C${candle.x + 9.5} ${wickTopY - 17} ${candle.x + 8.5} ${wickTopY - 3} ${candle.x} ${wickTopY + 1} C${candle.x - 8.5} ${wickTopY - 3} ${candle.x - 9.5} ${wickTopY - 17} ${candle.x} ${wickTopY - 30} Z`}
                            fill="url(#flameRealistic)"
                          />
                          {/* Incandescent white-gold inner core */}
                          <path
                            d={`M${candle.x} ${wickTopY - 19} C${candle.x + 4.2} ${wickTopY - 11} ${candle.x + 3.8} ${wickTopY - 3.5} ${candle.x} ${wickTopY - 1.5} C${candle.x - 3.8} ${wickTopY - 3.5} ${candle.x - 4.2} ${wickTopY - 11} ${candle.x} ${wickTopY - 19} Z`}
                            fill="#ffffff"
                            fillOpacity="0.94"
                          />
                        </g>
                      </g>
                    ) : (
                      justBlown && (
                        <g key={`smoke-${idx}-${extinguishedAt[idx]}`}>
                          {/* Tiny fading orange ember right at the freshly blown wick tip */}
                          <motion.circle
                            cx={candle.x}
                            cy={wickTopY}
                            r="2.4"
                            fill="#fb923c"
                            initial={{ opacity: 0.95, scale: 1.15 }}
                            animate={{ opacity: 0, scale: 0.35 }}
                            transition={{ duration: 1.5, ease: 'easeOut' }}
                          />
                          {/* Multi-wisp curling silver smoke rising gently */}
                          <g className="animate-smoke-rise">
                            <path
                              d={`M${candle.x} ${wickTopY - 2} Q${candle.x + 6} ${wickTopY - 12} ${candle.x - 3} ${wickTopY - 22} Q${candle.x - 8} ${wickTopY - 31} ${candle.x + 3} ${wickTopY - 42}`}
                              fill="none"
                              stroke="#a88b9b"
                              strokeWidth="2.1"
                              strokeLinecap="round"
                              strokeOpacity="0.65"
                            />
                            <path
                              d={`M${candle.x + 1} ${wickTopY - 6} Q${candle.x - 5} ${wickTopY - 16} ${candle.x + 4} ${wickTopY - 28}`}
                              fill="none"
                              stroke="#cbb5c1"
                              strokeWidth="1.4"
                              strokeLinecap="round"
                              strokeOpacity="0.45"
                            />
                            <circle cx={candle.x + 2} cy={wickTopY - 46} r="3.4" fill="#c7b0bd" fillOpacity="0.35" />
                          </g>
                        </g>
                      )
                    )}
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Live breath meter ONLY while mic is actively listening */}
          {micActive && litCount > 0 && (
            <div className="mx-auto mt-2 max-w-[210px]">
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

          {/* Primary Candle Controls */}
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
                  onClick={launchFireworks}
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

          {/* Interactive Birthday Sky Lantern Wish Releaser */}
          <div className="relative mt-7 border-t border-[#f4cfe0] pt-6">
            <p className="text-xs font-semibold tracking-[0.18em] text-[#b82362]/85">
              Release a Glowing Wish Lantern
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                releaseLantern();
              }}
              className="mx-auto mt-3 flex max-w-md items-center gap-2"
            >
              <input
                type="text"
                value={wishText}
                onChange={(e) => setWishText(e.target.value)}
                maxLength={60}
                placeholder="Write a birthday wish..."
                aria-label="Write a birthday wish to release as a sky lantern"
                className="min-h-[44px] flex-1 rounded-full border border-[#ecc0d5] bg-white px-4 text-xs text-[#43152a] placeholder:text-[#a86a87] focus:border-[#d9387a] focus:outline-none sm:text-sm"
              />
              <button
                type="submit"
                className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full bg-[#c82d6f] px-4 py-2 text-xs font-semibold text-white shadow-sm transition-transform hover:scale-[1.03] hover:bg-[#b02360] active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c82d6f]"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="whitespace-nowrap">Send</span>
              </button>
            </form>

            {/* Quick 1-tap lantern wishes for effortless mobile magic */}
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              {QUICK_WISHES.map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => releaseLantern(w)}
                  className="rounded-full border border-[#f2c8dc] bg-white/85 px-3 py-1.5 text-[11px] font-medium text-[#8a2e58] transition-colors hover:border-[#d9387a] hover:bg-[#fce7f2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c82d6f]"
                >
                  {w}
                </button>
              ))}
            </div>
          </div>
        </div>
      </motion.div>
    </>
  );
};
