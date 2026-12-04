import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  CRIMSON_ASCII_RAMP,
  clamp01,
  computeAsciiGridMetrics,
  evaluateCrimsonAsciiHeart,
  evaluateCrimsonAsciiRose,
  evaluateCrimsonFlameOrb,
  lerp,
  smoothstep,
  type RgbResult,
} from '../../utils/crimsonAsciiEngine';

interface Heart3DSceneProps {
  onComplete: () => void;
}

/**
 * SCENE 4 — INTERACTIVE CRIMSON ASCII HEART -> BLOOMING CRIMSON ASCII ROSE -> MEMORIES
 *
 * Continues seamlessly on the exact same pitch-black ASCII scanline canvas & heart
 * that just formed inside Hanen's pupil:
 *   - Pulsing Crimson ASCII Heart waits for her tap / click
 *   - On tap/click: a Crimson Flame surge unfurls the heart into a lush, multi-whorl
 *     3D-shaded Crimson ASCII Rose (in the exact same visual style!)
 *   - Holds in full slow-breathing bloom before diving into the warm rose-pearl
 *     light straight into her Memories video gallery!
 */
export const Heart3DScene: React.FC<Heart3DSceneProps> = ({ onComplete }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bloomStartRef = useRef<number | null>(null);
  const completedRef = useRef(false);
  const pointerActiveRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const [stage, setStage] = useState<'ready' | 'blooming' | 'exiting'>('ready');

  const triggerRoseBloom = () => {
    if (bloomStartRef.current !== null) return;
    bloomStartRef.current = performance.now();
    setStage('blooming');
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    let cancelled = false;
    let rafId = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let metrics = computeAsciiGridMetrics(window.innerWidth, window.innerHeight);

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      metrics = computeAsciiGridMetrics(w, h);
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
    };
    resize();
    window.addEventListener('resize', resize);

    const heartOut: RgbResult = { lum: 0, r: 0, g: 0, b: 0 };
    const burstOut: RgbResult = { lum: 0, r: 0, g: 0, b: 0 };
    const roseOut: RgbResult = { lum: 0, r: 0, g: 0, b: 0 };
    const rampLen = CRIMSON_ASCII_RAMP.length - 1;

    const colorCache = new Map<number, string>();
    const getRgbStr = (r: number, g: number, b: number): string => {
      const rq = r & 0xf8;
      const gq = g & 0xf8;
      const bq = b & 0xf8;
      const key = (rq << 16) | (gq << 8) | bq;
      let s = colorCache.get(key);
      if (!s) {
        s = `rgb(${rq},${gq},${bq})`;
        colorCache.set(key, s);
      }
      return s;
    };

    const startTime = performance.now();
    let hoverEnergy = 0;
    let exitTriggered = false;

    const renderLoop = (now: number) => {
      if (cancelled) return;
      const elapsed = (now - startTime) / 1000;
      const bloomElapsed = bloomStartRef.current !== null ? (now - bloomStartRef.current) / 1000 : 0;

      // Smoothly ease hover glow while waiting for tap
      const targetHover = pointerActiveRef.current && bloomStartRef.current === null ? 0.16 : 0;
      hoverEnergy += (targetHover - hoverEnergy) * 0.08;

      // Trigger luminous transition veil into Memories after she enjoys the full bloomed ASCII rose
      if (bloomStartRef.current !== null && bloomElapsed >= 4.25 && !exitTriggered) {
        exitTriggered = true;
        setStage('exiting');
      }

      if (bloomStartRef.current !== null && bloomElapsed >= 5.35 && !completedRef.current) {
        completedRef.current = true;
        onCompleteRef.current();
        return;
      }

      const { viewW, viewH, cols, rows, cellW, cellH, fontSize, minDim, cx, cy } = metrics;
      const invNorm = 1 / (minDim * 0.44);

      // Pure pitch-black Crimson Flame ASCII canvas
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#020204';
      ctx.fillRect(0, 0, viewW, viewH);

      ctx.font = `700 ${fontSize.toFixed(1)}px "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace`;
      ctx.textBaseline = 'top';

      // --- INTERACTIVE HEART -> CRIMSON FLAME BURST -> BLOOMING ROSE TIMELINE ---
      const isBlooming = bloomStartRef.current !== null;

      // 1. Heart matches exact scale 0.96 from EyeJourneyScene climax, then swells & opens on tap
      const heartFadeOut = isBlooming ? 1.0 - smoothstep(0.28, 1.25, bloomElapsed) : 1.0;
      const heartPulseSurge = isBlooming
        ? Math.sin(clamp01(bloomElapsed / 0.85) * Math.PI) * 0.82
        : hoverEnergy;
      const heartScale = isBlooming
        ? lerp(0.96, 1.32, smoothstep(0.0, 1.1, bloomElapsed))
        : 0.96 + hoverEnergy * 0.12;

      // 2. Brief incandescent Crimson Flame unfurl flash bridging Heart -> Rose (0.15s -> 1.55s)
      const burstStrength = isBlooming
        ? smoothstep(0.06, 0.45, bloomElapsed) * (1.0 - smoothstep(0.55, 1.55, bloomElapsed)) * 0.85
        : 0;
      const burstRadius = isBlooming ? lerp(0.22, 1.18, smoothstep(0.05, 1.35, bloomElapsed)) : 0;

      // 3. Multi-layered Crimson ASCII Rose unfurls petal by petal (0.35s -> 3.0s) with crisp emerald stem & leaves
      const roseAlpha = isBlooming ? smoothstep(0.38, 1.15, bloomElapsed) : 0;
      const roseBloomT = isBlooming ? smoothstep(0.35, 3.05, bloomElapsed) : 0;
      const diveZoom = isBlooming ? smoothstep(3.85, 5.35, bloomElapsed) : 0;
      const roseScale = lerp(0.96, 2.38, diveZoom * diveZoom) * (1 + Math.sin(elapsed * 1.4) * 0.016);

      const needsHeart = heartFadeOut > 0.01;
      const needsBurst = burstStrength > 0.01;
      const needsRose = roseAlpha > 0.01;

      let lastStyle = '';

      for (let row = 0; row < rows; row++) {
        const py = row * cellH;
        const uy = (py + cellH * 0.5 - cy) * invNorm;
        const pyInt = Math.floor(py);

        for (let col = 0; col < cols; col++) {
          const px = col * cellW;
          const ux = (px + cellW * 0.5 - cx) * invNorm;

          let lum = 0;
          let r = 0;
          let g = 0;
          let b = 0;

          if (needsHeart) {
            evaluateCrimsonAsciiHeart(ux, uy, elapsed, heartScale, heartPulseSurge, heartOut);
            if (heartOut.lum > 0.03) {
              lum = heartOut.lum * heartFadeOut;
              r = heartOut.r * heartFadeOut;
              g = heartOut.g * heartFadeOut;
              b = heartOut.b * heartFadeOut;
            }
          }

          if (needsBurst) {
            evaluateCrimsonFlameOrb(ux, uy, burstRadius, burstStrength, elapsed * 1.3, burstOut);
            if (burstOut.lum > 0.03) {
              lum = clamp01(lum + burstOut.lum * 0.85);
              r = Math.min(255, r + burstOut.r * 0.85);
              g = Math.min(255, g + burstOut.g * 0.85);
              b = Math.min(255, b + burstOut.b * 0.85);
            }
          }

          if (needsRose) {
            evaluateCrimsonAsciiRose(ux, uy, elapsed, roseBloomT, roseScale, roseOut);
            if (roseOut.lum > 0.03) {
              lum = clamp01(lum * (1 - roseAlpha * 0.84) + roseOut.lum * roseAlpha);
              r = Math.min(255, r * (1 - roseAlpha * 0.84) + roseOut.r * roseAlpha);
              g = Math.min(255, g * (1 - roseAlpha * 0.84) + roseOut.g * roseAlpha);
              b = Math.min(255, b * (1 - roseAlpha * 0.84) + roseOut.b * roseAlpha);
            }
          }

          if (lum < 0.065) continue;

          const charIdx = Math.min(rampLen, Math.max(1, Math.floor(lum * rampLen)));
          const ch = CRIMSON_ASCII_RAMP[charIdx];
          if (ch === ' ') continue;

          const style = getRgbStr(r, g, b);
          if (style !== lastStyle) {
            ctx.fillStyle = style;
            lastStyle = style;
          }
          ctx.fillText(ch, Math.floor(px), pyInt);
        }
      }

      rafId = window.requestAnimationFrame(renderLoop);
    };

    rafId = window.requestAnimationFrame(renderLoop);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <section
      aria-label="Crimson Heart to Blooming Rose"
      role="button"
      tabIndex={stage === 'ready' ? 0 : -1}
      onClick={triggerRoseBloom}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          triggerRoseBloom();
        }
      }}
      onPointerEnter={() => {
        pointerActiveRef.current = true;
      }}
      onPointerLeave={() => {
        pointerActiveRef.current = false;
      }}
      className={`relative h-screen w-full overflow-hidden bg-[#020204] focus-visible:outline-none ${
        stage === 'ready' ? 'cursor-pointer' : 'cursor-default'
      }`}
    >
      <canvas ref={canvasRef} className="fixed inset-0 block h-full w-full" />

      {/* Whisper-quiet unboxed prompt strictly while waiting for her tap */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{
          opacity: stage === 'ready' ? 1 : 0,
          y: stage === 'ready' ? 0 : 10,
        }}
        transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
        className="pointer-events-none fixed bottom-24 left-1/2 z-20 -translate-x-1/2 text-center"
      >
        <p className="font-mono text-xs tracking-[0.26em] text-[#ff7a98]/75">
          tap the heart
        </p>
      </motion.div>

      {/* Seamless midnight-black veil melting directly into the pitch-black coded Stargazer Lilies */}
      <motion.div
        aria-hidden="true"
        initial={false}
        animate={{ opacity: stage === 'exiting' ? 1 : 0 }}
        transition={{ duration: 1.05, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-none fixed inset-0 z-30 bg-gradient-to-b from-[#16020a] via-[#060103] to-black"
      />
    </section>
  );
};
