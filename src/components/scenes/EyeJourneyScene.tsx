import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { EYE_ASSET } from '../../config/assets';
import { usePersistentAudio } from '../../context/AudioContext';

interface EyeJourneySceneProps {
  onComplete: () => void;
}

type EyePhase = 'ascii' | 'crystallize' | 'blink' | 'zoom' | 'portal';

const ASCII_RAMP = ' .,:;i1tfLCG08@';

interface AsciiCell {
  ch: string;
  r: number;
  g: number;
  b: number;
  lum: number;
}

interface CalibratedEye {
  x: number; // normalized 0..1 on rotated frame
  y: number; // normalized 0..1 on rotated frame
  rx: number; // horizontal eye socket half-width (normalized to canvasW)
  ry: number; // vertical eye opening half-height (normalized to canvasH)
  skinRgb: [number, number, number];
  creaseRgb: [number, number, number];
}

/** Realistic human blink curve: brisk smooth close, gentle soft reopen */
function evaluateBlinkPulse(elapsed: number, startSec: number, durationSec = 0.34): number {
  const local = elapsed - startSec;
  if (local < 0 || local > durationSec) return 0;
  const t = local / durationSec;
  if (t < 0.34) {
    const u = t / 0.34;
    return u * u * (3 - 2 * u);
  }
  const u = (t - 0.34) / 0.66;
  const inv = 1 - u;
  return inv * inv * (3 - 2 * inv);
}

/**
 * Draws a crisp, luminous ruby-pink heart nestled accurately INSIDE the dark pupil.
 * Keeps a jewel-like proportion inside the iris before expanding cleanly during the dive.
 */
function drawHeartInsidePupil(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  heartRadius: number,
  opacity: number,
  beatScale: number
) {
  if (opacity <= 0.01 || heartRadius <= 0.5) return;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(beatScale, beatScale);

  // Subtle dark pupil depth ring so the pink heart reads crisply inside her iris
  const pupilShade = ctx.createRadialGradient(0, 0, heartRadius * 0.2, 0, 0, heartRadius * 2.15);
  pupilShade.addColorStop(0, `rgba(28, 6, 18, ${0.72 * opacity})`);
  pupilShade.addColorStop(0.62, `rgba(42, 10, 26, ${0.42 * opacity})`);
  pupilShade.addColorStop(1, 'rgba(28, 6, 18, 0)');
  ctx.fillStyle = pupilShade;
  ctx.beginPath();
  ctx.arc(0, 0, heartRadius * 2.15, 0, Math.PI * 2);
  ctx.fill();

  // Warm rose-pink aura shining from the center of her pupil
  const glow = ctx.createRadialGradient(0, 0, heartRadius * 0.1, 0, 0, heartRadius * 1.9);
  glow.addColorStop(0, `rgba(255, 182, 220, ${0.88 * opacity})`);
  glow.addColorStop(0.45, `rgba(236, 72, 153, ${0.52 * opacity})`);
  glow.addColorStop(1, 'rgba(236, 72, 153, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, heartRadius * 1.9, 0, Math.PI * 2);
  ctx.fill();

  // Sculpted glowing heart path centered dead-on (0, 0)
  const s = heartRadius;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.58);
  ctx.bezierCurveTo(s * 0.2, s * 0.4, s * 0.84, 0, s * 0.84, -s * 0.34);
  ctx.bezierCurveTo(s * 0.84, -s * 0.72, s * 0.36, -s * 0.86, 0, -s * 0.46);
  ctx.bezierCurveTo(-s * 0.36, -s * 0.86, -s * 0.84, -s * 0.72, -s * 0.84, -s * 0.34);
  ctx.bezierCurveTo(-s * 0.84, 0, -s * 0.2, s * 0.4, 0, s * 0.58);
  ctx.closePath();

  const fillGrad = ctx.createRadialGradient(-s * 0.2, -s * 0.3, s * 0.06, 0, 0, s * 1.05);
  fillGrad.addColorStop(0, `rgba(255, 245, 250, ${opacity})`);
  fillGrad.addColorStop(0.32, `rgba(255, 134, 194, ${opacity})`);
  fillGrad.addColorStop(0.75, `rgba(230, 41, 115, ${0.98 * opacity})`);
  fillGrad.addColorStop(1, `rgba(155, 18, 76, ${0.95 * opacity})`);
  ctx.fillStyle = fillGrad;
  ctx.fill();

  // Fine bright rim highlight + tiny catchlight sparkle inside the heart
  ctx.strokeStyle = `rgba(255, 224, 240, ${0.72 * opacity})`;
  ctx.lineWidth = Math.max(0.8, s * 0.07);
  ctx.stroke();

  ctx.fillStyle = `rgba(255, 255, 255, ${0.85 * opacity})`;
  ctx.beginPath();
  ctx.ellipse(-s * 0.27, -s * 0.35, s * 0.16, s * 0.09, -0.45, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Draws a soft, skin-blended realistic blinking eyelid across a calibrated almond eye opening.
 * Uses feathered radial edge fade + curved upper lash arc so there are no harsh oval borders.
 */
function drawRealisticEyelidBlink(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  blink: number,
  skinRgb: [number, number, number],
  creaseRgb: [number, number, number]
) {
  if (blink <= 0.004) return;
  const [sr, sg, sb] = skinRgb;
  const [cr, cg, cb] = creaseRgb;

  ctx.save();
  // Almond-shaped eye aperture clip matching a real human eye silhouette
  ctx.beginPath();
  ctx.moveTo(cx - rx, cy + ry * 0.04);
  ctx.bezierCurveTo(
    cx - rx * 0.55,
    cy - ry * 1.08,
    cx + rx * 0.55,
    cy - ry * 1.08,
    cx + rx,
    cy + ry * 0.04
  );
  ctx.bezierCurveTo(
    cx + rx * 0.55,
    cy + ry * 0.96,
    cx - rx * 0.55,
    cy + ry * 0.96,
    cx - rx,
    cy + ry * 0.04
  );
  ctx.closePath();
  ctx.clip();

  // Upper eyelid descending smoothly down over ~80% of the eye height
  const upperEdgeY = cy - ry * 1.02 + blink * ry * 1.66;
  const upperGrad = ctx.createLinearGradient(cx, cy - ry * 1.15, cx, upperEdgeY + ry * 0.16);
  upperGrad.addColorStop(0, `rgba(${sr}, ${sg}, ${sb}, 0.97)`);
  upperGrad.addColorStop(0.68, `rgba(${Math.round(sr * 0.91)}, ${Math.round(sg * 0.87)}, ${Math.round(sb * 0.89)}, 0.98)`);
  upperGrad.addColorStop(0.92, `rgba(${cr}, ${cg}, ${cb}, 0.98)`);
  upperGrad.addColorStop(1, `rgba(42, 16, 26, 0.94)`);

  ctx.fillStyle = upperGrad;
  ctx.beginPath();
  ctx.moveTo(cx - rx * 1.15, cy - ry * 1.35);
  ctx.lineTo(cx + rx * 1.15, cy - ry * 1.35);
  ctx.lineTo(cx + rx * 1.15, upperEdgeY - ry * 0.12);
  ctx.quadraticCurveTo(
    cx,
    upperEdgeY + ry * (0.24 * blink),
    cx - rx * 1.15,
    upperEdgeY - ry * 0.12
  );
  ctx.closePath();
  ctx.fill();

  // Curved upper eyelash line gliding naturally down with the lid
  ctx.strokeStyle = `rgba(34, 14, 22, ${0.55 + blink * 0.42})`;
  ctx.lineWidth = Math.max(2.2, ry * 0.11);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.92, upperEdgeY - ry * 0.08);
  ctx.quadraticCurveTo(
    cx,
    upperEdgeY + ry * (0.24 * blink),
    cx + rx * 0.92,
    upperEdgeY - ry * 0.08
  );
  ctx.stroke();

  // Subtle lower lid rising gently (~20%) to meet the upper lashes cleanly
  const lowerEdgeY = cy + ry * 0.96 - blink * ry * 0.36;
  const lowerGrad = ctx.createLinearGradient(cx, lowerEdgeY - ry * 0.08, cx, cy + ry * 1.15);
  lowerGrad.addColorStop(0, `rgba(${Math.round(sr * 0.93)}, ${Math.round(sg * 0.89)}, ${Math.round(sb * 0.91)}, 0.92)`);
  lowerGrad.addColorStop(1, `rgba(${sr}, ${sg}, ${sb}, 0.96)`);

  ctx.fillStyle = lowerGrad;
  ctx.beginPath();
  ctx.moveTo(cx - rx * 1.15, cy + ry * 1.3);
  ctx.lineTo(cx + rx * 1.15, cy + ry * 1.3);
  ctx.lineTo(cx + rx * 1.15, lowerEdgeY + ry * 0.06);
  ctx.quadraticCurveTo(
    cx,
    lowerEdgeY - ry * (0.07 * blink),
    cx - rx * 1.15,
    lowerEdgeY + ry * 0.06
  );
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

export const EyeJourneyScene: React.FC<EyeJourneySceneProps> = ({ onComplete }) => {
  const { triggerFairySong } = usePersistentAudio();

  const asciiCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const photoCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [phase, setPhase] = useState<EyePhase>('ascii');
  const [imageReady, setImageReady] = useState(false);
  const [canvasDims, setCanvasDims] = useState<{ w: number; h: number }>({ w: 720, h: 270 });

  const fairyTriggeredRef = useRef(false);
  const completedRef = useRef(false);

  const advanceToHeart = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    if (!fairyTriggeredRef.current) {
      fairyTriggeredRef.current = true;
      triggerFairySong();
    }
    onComplete();
  };

  useEffect(() => {
    let cancelled = false;
    let rafId = 0;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.src = EYE_ASSET.imageSrc;

    const startPipeline = (loadedImg: HTMLImageElement | null) => {
      if (cancelled) return;
      const asciiCanvas = asciiCanvasRef.current;
      const photoCanvas = photoCanvasRef.current;
      if (!asciiCanvas || !photoCanvas) return;

      const viewW = Math.min(window.innerWidth * 0.92, 920);
      const naturalAspect = loadedImg
        ? Math.abs(EYE_ASSET.rotationDeg) % 180 === 90
          ? loadedImg.naturalHeight / Math.max(1, loadedImg.naturalWidth)
          : loadedImg.naturalWidth / Math.max(1, loadedImg.naturalHeight)
        : 2.82;

      const canvasW = Math.floor(viewW);
      const canvasH = Math.floor(canvasW / Math.max(1.6, Math.min(naturalAspect, 2.95)));
      setCanvasDims({ w: canvasW, h: canvasH });

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      photoCanvas.width = canvasW * dpr;
      photoCanvas.height = canvasH * dpr;
      photoCanvas.style.width = `${canvasW}px`;
      photoCanvas.style.height = `${canvasH}px`;

      asciiCanvas.width = canvasW * dpr;
      asciiCanvas.height = canvasH * dpr;
      asciiCanvas.style.width = `${canvasW}px`;
      asciiCanvas.style.height = `${canvasH}px`;

      // 1. Pre-render her clean upright rotated eye photo onto offscreen buffer
      const baseBuffer = document.createElement('canvas');
      baseBuffer.width = canvasW * dpr;
      baseBuffer.height = canvasH * dpr;
      const bCtx = baseBuffer.getContext('2d')!;
      bCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (loadedImg) {
        bCtx.save();
        bCtx.translate(canvasW / 2, canvasH / 2);
        bCtx.rotate((EYE_ASSET.rotationDeg * Math.PI) / 180);
        const isRot90 = Math.abs(EYE_ASSET.rotationDeg) % 180 === 90;
        const drawW = isRot90 ? canvasH : canvasW;
        const drawH = isRot90 ? canvasW : canvasH;
        bCtx.drawImage(loadedImg, -drawW / 2, -drawH / 2, drawW, drawH);
        bCtx.restore();

        // Soft dark berry rim vignette so photo edges melt gracefully into the backdrop
        const vig = bCtx.createRadialGradient(
          canvasW * 0.5,
          canvasH * 0.5,
          canvasH * 0.34,
          canvasW * 0.5,
          canvasH * 0.5,
          canvasW * 0.56
        );
        vig.addColorStop(0, 'rgba(255, 195, 224, 0.03)');
        vig.addColorStop(0.78, 'rgba(38, 9, 23, 0.25)');
        vig.addColorStop(1, 'rgba(20, 4, 12, 0.92)');
        bCtx.fillStyle = vig;
        bCtx.fillRect(0, 0, canvasW, canvasH);
      }

      // 2. Sample rotated photo for ASCII art & exact skin tones near her cheeks/nose bridge
      const cols = canvasW < 520 ? 78 : 118;
      const rows = Math.max(22, Math.floor((cols / naturalAspect) * 0.56));

      const sampleCanvas = document.createElement('canvas');
      sampleCanvas.width = cols;
      sampleCanvas.height = rows;
      const sCtx = sampleCanvas.getContext('2d')!;
      sCtx.drawImage(baseBuffer, 0, 0, canvasW * dpr, canvasH * dpr, 0, 0, cols, rows);
      const pixels = sCtx.getImageData(0, 0, cols, rows).data;

      const sampleAverageRgb = (nx: number, ny: number): [number, number, number] => {
        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        let count = 0;
        const cx = Math.round(nx * (cols - 1));
        const cy = Math.round(ny * (rows - 1));
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            const px = Math.max(0, Math.min(cols - 1, cx + dx));
            const py = Math.max(0, Math.min(rows - 1, cy + dy));
            const i = (py * cols + px) * 4;
            rSum += pixels[i];
            gSum += pixels[i + 1];
            bSum += pixels[i + 2];
            count += 1;
          }
        }
        return [
          Math.round(rSum / count),
          Math.round(gSum / count),
          Math.round(bSum / count),
        ];
      };

      const cells: AsciiCell[] = new Array(cols * rows);
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const idx = (y * cols + x) * 4;
          const r = pixels[idx];
          const g = pixels[idx + 1];
          const b = pixels[idx + 2];
          const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
          const boosted = Math.max(0, Math.min(1, (lum - 0.08) * 1.18));
          const charIdx = Math.min(
            ASCII_RAMP.length - 1,
            Math.floor(boosted * (ASCII_RAMP.length - 1))
          );

          cells[y * cols + x] = {
            ch: ASCII_RAMP[charIdx],
            r: Math.min(255, Math.round(r * 0.68 + 255 * 0.32)),
            g: Math.min(255, Math.round(g * 0.62 + 168 * 0.38)),
            b: Math.min(255, Math.round(b * 0.66 + 210 * 0.34)),
            lum: boosted,
          };
        }
      }

      // Sample clean warm skin tone from the bridge/cheek area below each eye (never eyelashes!)
      const leftSkin = sampleAverageRgb(0.42, 0.64);
      const rightSkin = sampleAverageRgb(0.56, 0.72);

      // Exact calibrated eye centers from the rotated 508x180 photo (never tricked by dark mascara!)
      const leftEye: CalibratedEye = {
        x: EYE_ASSET.leftPupilX,
        y: EYE_ASSET.leftPupilY,
        rx: 0.135,
        ry: 0.255,
        skinRgb: leftSkin,
        creaseRgb: [
          Math.round(leftSkin[0] * 0.72),
          Math.round(leftSkin[1] * 0.63),
          Math.round(leftSkin[2] * 0.68),
        ],
      };

      const rightEye: CalibratedEye = {
        x: EYE_ASSET.pupilFocalX,
        y: EYE_ASSET.pupilFocalY,
        rx: 0.138,
        ry: 0.27,
        skinRgb: rightSkin,
        creaseRgb: [
          Math.round(rightSkin[0] * 0.72),
          Math.round(rightSkin[1] * 0.63),
          Math.round(rightSkin[2] * 0.68),
        ],
      };

      setImageReady(true);

      const pCtx = photoCanvas.getContext('2d')!;
      const aCtx = asciiCanvas.getContext('2d')!;
      aCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const cellW = canvasW / cols;
      const cellH = canvasH / rows;
      const fontSize = Math.max(7, Math.min(12.2, cellH * 1.12));
      const startTime = performance.now();

      const drawFrame = (now: number) => {
        if (cancelled) return;
        const elapsed = (now - startTime) / 1000;

        // A. ASCII code eye portrait builds & glows during the first ~4.2s
        if (elapsed < 4.6) {
          const revealProgress = Math.min(1, elapsed / 2.05);
          const visibleRows = Math.ceil(rows * revealProgress);

          aCtx.clearRect(0, 0, canvasW, canvasH);
          aCtx.font = `500 ${fontSize}px "JetBrains Mono", monospace`;
          aCtx.textBaseline = 'top';

          for (let y = 0; y < visibleRows; y++) {
            const rowFade = Math.min(1, (revealProgress * rows - y) * 0.65);
            for (let x = 0; x < cols; x++) {
              const c = cells[y * cols + x];
              if (c.ch === ' ') continue;
              const shimmer = 0.84 + 0.16 * Math.sin(elapsed * 2.5 + x * 0.2 + y * 0.32);
              aCtx.fillStyle = `rgba(${c.r}, ${c.g}, ${c.b}, ${(0.28 + c.lum * 0.72) * rowFade * shimmer})`;
              aCtx.fillText(c.ch, x * cellW, y * cellH);
            }
          }
        }

        // B. Live Eye Canvas: base photo -> glowing heart INSIDE each calibrated pupil -> natural blink eyelids!
        pCtx.setTransform(1, 0, 0, 1, 0, 0);
        pCtx.clearRect(0, 0, canvasW * dpr, canvasH * dpr);
        pCtx.drawImage(baseBuffer, 0, 0);
        pCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

        // Two natural synchronized blinks on BOTH eyes (at 3.55s and 4.75s)
        const blink1 = evaluateBlinkPulse(elapsed, 3.55, 0.34);
        const blink2 = evaluateBlinkPulse(elapsed, 4.75, 0.36);
        const blinkAmount = Math.max(blink1, blink2);

        // Heart shines cleanly INSIDE her pupils right as her eyes open from Blink #1 and pulses!
        const heartRevealT = Math.max(0, Math.min(1, (elapsed - 3.65) / 0.85));
        const diveBoost = Math.max(0, Math.min(1, (elapsed - 5.85) / 2.0));
        const beatCycle = (elapsed * 1.25) % 1.0;
        const beatScale =
          1 +
          Math.exp(-Math.pow((beatCycle - 0.16) * 14, 2)) * 0.13 +
          Math.exp(-Math.pow((beatCycle - 0.36) * 16, 2)) * 0.08;

        const leftX = leftEye.x * canvasW;
        const leftY = leftEye.y * canvasH;
        const rightX = rightEye.x * canvasW;
        const rightY = rightEye.y * canvasH;

        // Crisp jewel-sized heart nestled accurately inside her circular dark pupil
        const basePupilHeartRadius = Math.max(6.5, canvasH * 0.062);
        const rightHeartRadius = basePupilHeartRadius * (1 + diveBoost * 0.55);
        const leftHeartRadius = basePupilHeartRadius * 0.84;

        if (heartRevealT > 0.01) {
          drawHeartInsidePupil(pCtx, leftX, leftY, leftHeartRadius, heartRevealT * 0.78, beatScale);
          drawHeartInsidePupil(pCtx, rightX, rightY, rightHeartRadius, heartRevealT * 0.98, beatScale);
        }

        // Realistic curved eyelids blinking smoothly OVER both eyes (naturally hiding the pupil during closure!)
        if (blinkAmount > 0.004) {
          drawRealisticEyelidBlink(
            pCtx,
            leftX,
            leftY,
            leftEye.rx * canvasW,
            leftEye.ry * canvasH,
            blinkAmount,
            leftEye.skinRgb,
            leftEye.creaseRgb
          );
          drawRealisticEyelidBlink(
            pCtx,
            rightX,
            rightY,
            rightEye.rx * canvasW,
            rightEye.ry * canvasH,
            blinkAmount,
            rightEye.skinRgb,
            rightEye.creaseRgb
          );
        }

        if (elapsed < 10.6) {
          rafId = window.requestAnimationFrame(drawFrame);
        }
      };

      rafId = window.requestAnimationFrame(drawFrame);
    };

    img.onload = () => startPipeline(img);
    img.onerror = () => startPipeline(null);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  // Choreographed timeline:
  // 0.0s -> 2.9s : ASCII code eye portrait builds
  // 2.9s -> 5.8s : Real eyes appear, BOTH eyes blink naturally twice, glowing heart shines inside her pupil
  // 5.8s -> 7.8s : Pupil glides straight to exact screen center (50%, 50%) and zooms deep inside WITH the heart!
  // 7.8s -> 9.5s : Circular pupil portal opens seamlessly into the Giant 3D Heart!
  useEffect(() => {
    const t1 = window.setTimeout(() => {
      setPhase('crystallize');
      if (!fairyTriggeredRef.current) {
        fairyTriggeredRef.current = true;
        triggerFairySong();
      }
    }, 2900);

    const t2 = window.setTimeout(() => {
      setPhase('blink');
    }, 3500);

    const t3 = window.setTimeout(() => {
      setPhase('zoom');
    }, 5800);

    const t4 = window.setTimeout(() => {
      setPhase('portal');
    }, 7750);

    const t5 = window.setTimeout(() => {
      advanceToHeart();
    }, 9550);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
      window.clearTimeout(t5);
    };
  }, [triggerFairySong]);

  const originXPercent = `${(EYE_ASSET.pupilFocalX * 100).toFixed(1)}%`;
  const originYPercent = `${(EYE_ASSET.pupilFocalY * 100).toFixed(1)}%`;

  // Exact pixel offset that moves her pupil from (80.5%, 42.5%) straight to exact viewport center (50%, 50%)!
  const centerShiftX = (0.5 - EYE_ASSET.pupilFocalX) * canvasDims.w;
  const centerShiftY = (0.5 - EYE_ASSET.pupilFocalY) * canvasDims.h;

  const isZooming = phase === 'zoom' || phase === 'portal';

  return (
    <section
      className="relative flex min-h-screen w-full flex-col items-center justify-center overflow-hidden px-4 pb-24 pt-12"
      style={{
        background:
          'radial-gradient(ellipse at center, #390e24 0%, #1d0511 65%, #12030a 100%)',
      }}
    >
      {/* Subtle floating chapter context */}
      <motion.div
        animate={{ opacity: isZooming ? 0 : 1, y: isZooming ? -14 : 0 }}
        transition={{ duration: 0.7 }}
        className="relative z-20 mb-6 text-center"
      >
        <p className="text-xs font-medium tracking-[0.22em] text-[#ffadd2]/80">
          {phase === 'ascii' ? 'Her Eyes · Written in Light' : 'Fairy · John Michael Howell'}
        </p>
      </motion.div>

      {/* Eye Canvas Stage — pupil centers mathematically at (50%, 50%) as we dive inside WITH the heart */}
      <div className="relative z-10 flex items-center justify-center">
        <motion.div
          animate={{
            x: isZooming ? centerShiftX : 0,
            y: isZooming ? centerShiftY : 0,
            scale:
              phase === 'portal'
                ? 18
                : phase === 'zoom'
                  ? 8.5
                  : phase === 'blink' || phase === 'crystallize'
                    ? 1.06
                    : 1,
            opacity: phase === 'portal' ? 0.08 : 1,
          }}
          transition={{
            duration: phase === 'portal' ? 1.8 : phase === 'zoom' ? 2.15 : 1.25,
            ease: [0.22, 1, 0.36, 1],
          }}
          style={{ transformOrigin: `${originXPercent} ${originYPercent}` }}
          className="relative overflow-hidden rounded-3xl border border-[#ff9ec7]/20 bg-[#19050f] shadow-[0_24px_90px_rgba(244,114,182,0.22)]"
        >
          {/* Live Eye Canvas: upright photo + heart inside calibrated pupils + realistic blinking eyelids */}
          <canvas
            ref={photoCanvasRef}
            className="block transition-opacity duration-[1350ms] ease-out"
            style={{
              opacity: phase === 'ascii' ? 0.14 : 1,
            }}
          />

          {/* Dynamic glowing ASCII code portrait of her eyes */}
          <canvas
            ref={asciiCanvasRef}
            className="pointer-events-none absolute inset-0 block transition-opacity duration-[1300ms] ease-out"
            style={{
              opacity: !imageReady ? 0 : phase === 'ascii' ? 1 : phase === 'crystallize' ? 0.16 : 0,
            }}
          />

          {/* Subtle luminous iris halo locked precisely on her pupil center */}
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0, scale: 1.4 }}
            animate={{
              opacity: phase === 'blink' ? 0.72 : phase === 'zoom' ? 0.25 : 0,
              scale: phase === 'blink' ? 1 : 0.75,
            }}
            transition={{ duration: 0.95, ease: [0.16, 1, 0.3, 1] }}
            style={{
              left: originXPercent,
              top: originYPercent,
            }}
            className="pointer-events-none absolute h-14 w-14 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#ffd0e6]/65 shadow-[0_0_24px_rgba(255,158,207,0.7)]"
          />
        </motion.div>
      </div>

      {/* Action button beneath her eye */}
      <motion.div
        animate={{ opacity: isZooming ? 0 : 1, y: isZooming ? 16 : 0 }}
        transition={{ duration: 0.75 }}
        className="relative z-20 mt-8 max-w-xl text-center"
      >
        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={advanceToHeart}
            className="inline-flex items-center gap-2 rounded-full border border-[#ff9ec7]/35 bg-[#3a0f25]/80 px-5 py-2.5 text-xs font-medium text-[#ffd8ea] transition-all hover:border-[#ff9ec7]/70 hover:bg-[#521534] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f472b6]"
          >
            <span className="whitespace-nowrap">Enter Her Universe</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </motion.div>

      {/* Circular Pupil Portal Expansion dead-center at (50%, 50%) — flying straight in WITH the glowing heart */}
      <motion.div
        aria-hidden="true"
        initial={false}
        animate={{
          clipPath:
            phase === 'portal'
              ? 'circle(150% at 50% 50%)'
              : phase === 'zoom'
                ? 'circle(13% at 50% 50%)'
                : 'circle(0% at 50% 50%)',
          opacity: phase === 'portal' ? 1 : phase === 'zoom' ? 0.78 : 0,
        }}
        transition={{
          duration: phase === 'portal' ? 1.75 : 1.35,
          ease: [0.22, 1, 0.36, 1],
        }}
        className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center"
        style={{
          background:
            'radial-gradient(circle at center, #ff9ec7 0%, #d9387a 36%, #6a133c 72%, #2a0819 100%)',
        }}
      >
        {/* Radiant heart carried straight out of her pupil into the Giant 3D Heart */}
        <motion.svg
          viewBox="0 0 120 110"
          animate={{
            scale: phase === 'portal' ? 4.2 : phase === 'zoom' ? 1.15 : 0.22,
            opacity: phase === 'portal' ? 0.94 : phase === 'zoom' ? 0.96 : 0,
          }}
          transition={{ duration: 1.65, ease: [0.22, 1, 0.36, 1] }}
          className="h-28 w-28 drop-shadow-[0_0_40px_rgba(255,158,207,0.95)]"
        >
          <defs>
            <radialGradient id="pupilHeartPortalGrad" cx="35%" cy="30%" r="72%">
              <stop offset="0%" stopColor="#fff4fa" />
              <stop offset="38%" stopColor="#ff85c0" />
              <stop offset="80%" stopColor="#e62973" />
              <stop offset="100%" stopColor="#941248" />
            </radialGradient>
          </defs>
          <path
            d="M60 100 C54 94 10 66 10 34 C10 14 26 4 42 4 C51 4 57 9 60 16 C63 9 69 4 78 4 C94 4 110 14 110 34 C110 66 66 94 60 100 Z"
            fill="url(#pupilHeartPortalGrad)"
          />
        </motion.svg>
      </motion.div>
    </section>
  );
};
