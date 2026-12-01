import React, { useEffect, useRef } from 'react';
import { EYE_ASSET } from '../../config/assets';
import { usePersistentAudio } from '../../context/AudioContext';
import {
  CRIMSON_ASCII_RAMP,
  clamp01,
  computeAsciiGridMetrics,
  evaluateCrimsonAsciiHeart,
  evaluateCrimsonFlameOrb,
  lerp,
  smoothstep,
  type RgbResult,
} from '../../utils/crimsonAsciiEngine';

interface EyeJourneySceneProps {
  onComplete: () => void;
}

/** Realistic human blink curve: brisk smooth close, gentle soft reopen */
function evaluateBlinkCurve(elapsed: number, startSec: number, durationSec: number): number {
  const local = elapsed - startSec;
  if (local <= 0 || local >= durationSec) return 0;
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
 * Draws a soft, skin-blended realistic blinking eyelid across a calibrated almond eye opening
 * directly on Hanen's real photograph.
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

  const upperEdgeY = cy - ry * 1.02 + blink * ry * 1.66;
  const upperGrad = ctx.createLinearGradient(cx, cy - ry * 1.15, cx, upperEdgeY + ry * 0.16);
  upperGrad.addColorStop(0, `rgba(${sr}, ${sg}, ${sb}, 0.97)`);
  upperGrad.addColorStop(
    0.68,
    `rgba(${Math.round(sr * 0.91)}, ${Math.round(sg * 0.87)}, ${Math.round(sb * 0.89)}, 0.98)`
  );
  upperGrad.addColorStop(0.92, `rgba(${cr}, ${cg}, ${cb}, 0.98)`);
  upperGrad.addColorStop(1, 'rgba(38, 16, 24, 0.94)');

  ctx.fillStyle = upperGrad;
  ctx.beginPath();
  ctx.moveTo(cx - rx * 1.15, cy - ry * 1.35);
  ctx.lineTo(cx + rx * 1.15, cy - ry * 1.35);
  ctx.lineTo(cx + rx * 1.15, upperEdgeY - ry * 0.12);
  ctx.quadraticCurveTo(cx, upperEdgeY + ry * (0.24 * blink), cx - rx * 1.15, upperEdgeY - ry * 0.12);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = `rgba(32, 14, 20, ${0.55 + blink * 0.42})`;
  ctx.lineWidth = Math.max(2.0, ry * 0.11);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.92, upperEdgeY - ry * 0.08);
  ctx.quadraticCurveTo(cx, upperEdgeY + ry * (0.24 * blink), cx + rx * 0.92, upperEdgeY - ry * 0.08);
  ctx.stroke();

  const lowerEdgeY = cy + ry * 0.96 - blink * ry * 0.36;
  const lowerGrad = ctx.createLinearGradient(cx, lowerEdgeY - ry * 0.08, cx, cy + ry * 1.15);
  lowerGrad.addColorStop(
    0,
    `rgba(${Math.round(sr * 0.93)}, ${Math.round(sg * 0.89)}, ${Math.round(sb * 0.91)}, 0.92)`
  );
  lowerGrad.addColorStop(1, `rgba(${sr}, ${sg}, ${sb}, 0.96)`);

  ctx.fillStyle = lowerGrad;
  ctx.beginPath();
  ctx.moveTo(cx - rx * 1.15, cy + ry * 1.3);
  ctx.lineTo(cx + rx * 1.15, cy + ry * 1.3);
  ctx.lineTo(cx + rx * 1.15, lowerEdgeY + ry * 0.06);
  ctx.quadraticCurveTo(cx, lowerEdgeY - ry * (0.07 * blink), cx - rx * 1.15, lowerEdgeY + ry * 0.06);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

/**
 * SCENE 3 — HANEN'S REAL EYES -> ZOOM INTO HER PUPIL -> CRIMSON FLAME ASCII -> CRIMSON ASCII HEART
 *
 *   0.0s – 1.1s : Hanen's exact REAL photo (both eyes upright, ZERO ASCII) fades cleanly out of pitch black
 *   1.1s – 2.5s : Both of her real eyes blink naturally together
 *   2.5s – 5.2s : Smooth pan & exponential zoom straight into her real pupil (locked at exact screen center)
 *   3.9s – 6.2s : Inside her dark pupil, Crimson Flame ASCII ignites & expands as the photo dissolves into black
 *   6.2s – 7.9s : Swirling Crimson Flame ASCII morphs into the crisp 3D Crimson ASCII Heart
 *   8.1s        : Seamless zero-flicker handoff to interactive Crimson Heart -> Blooming Crimson Rose!
 */
export const EyeJourneyScene: React.FC<EyeJourneySceneProps> = ({ onComplete }) => {
  const { triggerFairySong } = usePersistentAudio();
  const photoCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const asciiCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const completedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    triggerFairySong();
  }, [triggerFairySong]);

  useEffect(() => {
    const photoCanvas = photoCanvasRef.current;
    const asciiCanvas = asciiCanvasRef.current;
    if (!photoCanvas || !asciiCanvas) return;

    const pCtx = photoCanvas.getContext('2d', { alpha: false });
    const aCtx = asciiCanvas.getContext('2d', { alpha: true });
    if (!pCtx || !aCtx) return;

    let cancelled = false;
    let rafId = 0;

    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let metrics = computeAsciiGridMetrics(window.innerWidth, window.innerHeight);

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      metrics = computeAsciiGridMetrics(w, h);

      photoCanvas.width = Math.floor(w * dpr);
      photoCanvas.height = Math.floor(h * dpr);
      photoCanvas.style.width = `${w}px`;
      photoCanvas.style.height = `${h}px`;

      asciiCanvas.width = Math.floor(w * dpr);
      asciiCanvas.height = Math.floor(h * dpr);
      asciiCanvas.style.width = `${w}px`;
      asciiCanvas.style.height = `${h}px`;
    };
    resize();
    window.addEventListener('resize', resize);

    // Offscreen upright high-res buffer for Hanen's exact real eye photo
    const bufW = 1016;
    const bufH = 360;
    const photoBuffer = document.createElement('canvas');
    photoBuffer.width = bufW;
    photoBuffer.height = bufH;
    const bCtx = photoBuffer.getContext('2d')!;
    bCtx.fillStyle = '#020204';
    bCtx.fillRect(0, 0, bufW, bufH);

    // Calibrated exact eye positions on rotated 508x180 photo
    const leftEyePos = { x: 0.222, y: 0.268, rx: 0.136, ry: 0.255 };
    const rightEyePos = { x: 0.793, y: 0.402, rx: 0.138, ry: 0.265 };
    let leftSkin: [number, number, number] = [204, 158, 162];
    let rightSkin: [number, number, number] = [200, 154, 158];
    let photoLoaded = false;

    const preparePhotoBuffer = (img: HTMLImageElement) => {
      bCtx.clearRect(0, 0, bufW, bufH);
      bCtx.save();
      bCtx.translate(bufW / 2, bufH / 2);
      bCtx.rotate((EYE_ASSET.rotationDeg * Math.PI) / 180);
      const isRot90 = Math.abs(EYE_ASSET.rotationDeg) % 180 === 90;
      const drawW = isRot90 ? bufH : bufW;
      const drawH = isRot90 ? bufW : bufH;
      bCtx.imageSmoothingEnabled = true;
      bCtx.imageSmoothingQuality = 'high';
      bCtx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
      bCtx.restore();

      // Sample real skin tones cleanly below each eye (avoiding lashes) for natural blink lids
      const sampleRgb = (nx: number, ny: number): [number, number, number] => {
        const sx = Math.round(nx * bufW);
        const sy = Math.round(ny * bufH);
        const data = bCtx.getImageData(Math.max(0, sx - 6), Math.max(0, sy - 6), 12, 12).data;
        let r = 0;
        let g = 0;
        let b = 0;
        const n = data.length / 4;
        for (let i = 0; i < data.length; i += 4) {
          r += data[i];
          g += data[i + 1];
          b += data[i + 2];
        }
        return [Math.round(r / n), Math.round(g / n), Math.round(b / n)];
      };

      leftSkin = sampleRgb(0.42, 0.66);
      rightSkin = sampleRgb(0.57, 0.74);

      // Soft feathered edge vignette so her real photo melts naturally into the pitch-black stage
      const topFade = bCtx.createLinearGradient(0, 0, 0, 34);
      topFade.addColorStop(0, '#020204');
      topFade.addColorStop(1, 'rgba(2,2,4,0)');
      bCtx.fillStyle = topFade;
      bCtx.fillRect(0, 0, bufW, 38);

      const botFade = bCtx.createLinearGradient(0, bufH - 38, 0, bufH);
      botFade.addColorStop(0, 'rgba(2,2,4,0)');
      botFade.addColorStop(1, '#020204');
      bCtx.fillStyle = botFade;
      bCtx.fillRect(0, bufH - 40, bufW, 40);

      const leftFade = bCtx.createLinearGradient(0, 0, 56, 0);
      leftFade.addColorStop(0, '#020204');
      leftFade.addColorStop(1, 'rgba(2,2,4,0)');
      bCtx.fillStyle = leftFade;
      bCtx.fillRect(0, 0, 60, bufH);

      const rightFade = bCtx.createLinearGradient(bufW - 56, 0, bufW, 0);
      rightFade.addColorStop(0, 'rgba(2,2,4,0)');
      rightFade.addColorStop(1, '#020204');
      bCtx.fillStyle = rightFade;
      bCtx.fillRect(bufW - 60, 0, 60, bufH);

      photoLoaded = true;
    };

    const flameOut: RgbResult = { lum: 0, r: 0, g: 0, b: 0 };
    const heartOut: RgbResult = { lum: 0, r: 0, g: 0, b: 0 };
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

    let startTime = 0;
    let loopStarted = false;

    const renderLoop = (now: number) => {
      if (cancelled) return;
      if (!startTime) startTime = now;
      const elapsed = (now - startTime) / 1000;

      // Seamless handoff to interactive Crimson Heart -> Blooming Rose
      if (elapsed >= 8.15 && !completedRef.current) {
        completedRef.current = true;
        onCompleteRef.current();
        return;
      }

      const { viewW, viewH, cols, rows, cellW, cellH, fontSize, minDim, cx, cy } = metrics;
      const invNorm = 1 / (minDim * 0.44);

      // --- 1. REAL PHOTO LAYER (NO ASCII — 100% Hanen's actual photo!) ---
      pCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      pCtx.fillStyle = '#020204';
      pCtx.fillRect(0, 0, viewW, viewH);

      const photoFadeIn = smoothstep(0.0, 0.85, elapsed);
      const photoFadeOut = 1.0 - smoothstep(4.55, 5.65, elapsed);
      const photoAlpha = photoFadeIn * photoFadeOut;

      // Natural double-eye blink at 1.45s before the zoom begins
      const blinkAmount = evaluateBlinkCurve(elapsed, 1.45, 0.42);

      // Smooth pan onto her right pupil (0.793, 0.402) + exponential dive inside her pupil!
      const panT = smoothstep(2.35, 3.85, elapsed);
      const zoomT = smoothstep(2.35, 5.35, elapsed);
      const zoom = 1.0 * Math.pow(16.5, zoomT * zoomT * (1.2 - 0.2 * zoomT));

      if (photoLoaded && photoAlpha > 0.005) {
        const photoAspect = bufW / bufH; // ~2.822
        const baseW = Math.min(viewW * 0.92, 880);
        const baseH = baseW / photoAspect;

        const targetLocalX = (rightEyePos.x - 0.5) * baseW;
        const targetLocalY = (rightEyePos.y - 0.5) * baseH;
        const camX = lerp(0, targetLocalX, panT);
        const camY = lerp(0, targetLocalY, panT);

        pCtx.save();
        pCtx.globalAlpha = photoAlpha;
        pCtx.translate(cx, cy);
        pCtx.scale(zoom, zoom);
        pCtx.translate(-camX, -camY);

        pCtx.imageSmoothingEnabled = true;
        pCtx.imageSmoothingQuality = 'high';
        pCtx.drawImage(photoBuffer, -baseW * 0.5, -baseH * 0.5, baseW, baseH);

        // Realistic blinking eyelids over BOTH of her real eyes
        if (blinkAmount > 0.004) {
          const lx = (leftEyePos.x - 0.5) * baseW;
          const ly = (leftEyePos.y - 0.5) * baseH;
          const rx = (rightEyePos.x - 0.5) * baseW;
          const ry = (rightEyePos.y - 0.5) * baseH;

          const leftCrease: [number, number, number] = [
            Math.round(leftSkin[0] * 0.72),
            Math.round(leftSkin[1] * 0.64),
            Math.round(leftSkin[2] * 0.68),
          ];
          const rightCrease: [number, number, number] = [
            Math.round(rightSkin[0] * 0.72),
            Math.round(rightSkin[1] * 0.64),
            Math.round(rightSkin[2] * 0.68),
          ];

          drawRealisticEyelidBlink(
            pCtx,
            lx,
            ly,
            leftEyePos.rx * baseW,
            leftEyePos.ry * baseH,
            blinkAmount,
            leftSkin,
            leftCrease
          );
          drawRealisticEyelidBlink(
            pCtx,
            rx,
            ry,
            rightEyePos.rx * baseW,
            rightEyePos.ry * baseH,
            blinkAmount,
            rightSkin,
            rightCrease
          );
        }

        // Subtle warm crimson reflection illuminating her real iris as the ASCII flame ignites inside her pupil
        const pupilGlowT = smoothstep(3.65, 5.05, elapsed);
        if (pupilGlowT > 0.01) {
          const pxCenter = (rightEyePos.x - 0.5) * baseW;
          const pyCenter = (rightEyePos.y - 0.5) * baseH;
          const glowR = baseH * 0.22;
          const irisGlow = pCtx.createRadialGradient(
            pxCenter,
            pyCenter,
            glowR * 0.08,
            pxCenter,
            pyCenter,
            glowR
          );
          irisGlow.addColorStop(0, `rgba(2, 2, 4, ${0.95 * pupilGlowT})`);
          irisGlow.addColorStop(0.5, `rgba(180, 18, 42, ${0.48 * pupilGlowT})`);
          irisGlow.addColorStop(1, 'rgba(180, 18, 42, 0)');
          pCtx.fillStyle = irisGlow;
          pCtx.beginPath();
          pCtx.arc(pxCenter, pyCenter, glowR, 0, Math.PI * 2);
          pCtx.fill();
        }

        pCtx.restore();
      }

      // --- 2. INSIDE-PUPIL ASCII LAYER (Crimson Flame ignites inside her pupil -> Crimson ASCII Heart!) ---
      aCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      aCtx.clearRect(0, 0, viewW, viewH);

      const flameIgnite = smoothstep(3.8, 5.1, elapsed);
      const flameRadius = lerp(0.06, 1.08, smoothstep(3.8, 6.1, elapsed));
      const flameToHeart = smoothstep(6.15, 7.75, elapsed);
      const flameStrength = flameIgnite * (1.0 - smoothstep(6.35, 7.75, elapsed));

      const heartAlpha = smoothstep(6.2, 7.6, elapsed);
      const heartScale = lerp(0.65, 0.96, smoothstep(6.2, 7.85, elapsed));
      const heartCoolingEnergy = (1.0 - flameToHeart) * 0.72;

      const needsFlame = flameStrength > 0.01;
      const needsHeart = heartAlpha > 0.01;

      if (needsFlame || needsHeart) {
        // Dark pitch-black pupil backdrop behind the expanding ASCII flame so characters read with razor contrast
        const portalBackdropAlpha = smoothstep(3.85, 5.15, elapsed);
        if (portalBackdropAlpha > 0.01) {
          const portalR = minDim * 0.44 * Math.max(flameRadius * 1.12, heartAlpha * 2.2);
          const bgGrad = aCtx.createRadialGradient(cx, cy, portalR * 0.45, cx, cy, portalR * 1.25);
          bgGrad.addColorStop(0, `rgba(2, 2, 4, ${Math.min(1, portalBackdropAlpha * 1.15)})`);
          bgGrad.addColorStop(0.72, `rgba(2, 2, 4, ${portalBackdropAlpha * 0.85})`);
          bgGrad.addColorStop(1, 'rgba(2, 2, 4, 0)');
          aCtx.fillStyle = bgGrad;
          aCtx.fillRect(0, 0, viewW, viewH);
        }

        aCtx.font = `700 ${fontSize.toFixed(1)}px "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace`;
        aCtx.textBaseline = 'top';

        let lastStyle = '';
        const activeBound = needsHeart ? 1.7 : flameRadius * 1.48;

        for (let row = 0; row < rows; row++) {
          const py = row * cellH;
          const uy = (py + cellH * 0.5 - cy) * invNorm;
          if (Math.abs(uy) > activeBound) continue;
          const pyInt = Math.floor(py);

          for (let col = 0; col < cols; col++) {
            const px = col * cellW;
            const ux = (px + cellW * 0.5 - cx) * invNorm;
            if (Math.abs(ux) > activeBound) continue;

            let lum = 0;
            let r = 0;
            let g = 0;
            let b = 0;

            if (needsFlame) {
              evaluateCrimsonFlameOrb(ux, uy, flameRadius, flameStrength, elapsed, flameOut);
              if (flameOut.lum > 0.03) {
                lum = flameOut.lum;
                r = flameOut.r;
                g = flameOut.g;
                b = flameOut.b;
              }
            }

            if (needsHeart) {
              evaluateCrimsonAsciiHeart(ux, uy, elapsed, heartScale, heartCoolingEnergy, heartOut);
              if (heartOut.lum > 0.03) {
                const ha = heartAlpha;
                lum = clamp01(lum * (1 - ha * 0.85) + heartOut.lum * ha);
                r = Math.min(255, r * (1 - ha * 0.85) + heartOut.r * ha);
                g = Math.min(255, g * (1 - ha * 0.85) + heartOut.g * ha);
                b = Math.min(255, b * (1 - ha * 0.85) + heartOut.b * ha);
              }
            }

            if (lum < 0.065) continue;

            const charIdx = Math.min(rampLen, Math.max(1, Math.floor(lum * rampLen)));
            const ch = CRIMSON_ASCII_RAMP[charIdx];
            if (ch === ' ') continue;

            const style = getRgbStr(r, g, b);
            if (style !== lastStyle) {
              aCtx.fillStyle = style;
              lastStyle = style;
            }
            aCtx.fillText(ch, Math.floor(px), pyInt);
          }
        }
      }

      rafId = window.requestAnimationFrame(renderLoop);
    };

    const startLoopOnce = () => {
      if (cancelled || loopStarted) return;
      loopStarted = true;
      rafId = window.requestAnimationFrame(renderLoop);
    };

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.src = EYE_ASSET.imageSrc;

    img.onload = () => {
      if (cancelled) return;
      preparePhotoBuffer(img);
      startLoopOnce();
    };
    img.onerror = () => {
      startLoopOnce();
    };

    const fallbackTimer = window.setTimeout(startLoopOnce, 600);

    return () => {
      cancelled = true;
      window.clearTimeout(fallbackTimer);
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <section
      aria-label="Her Eyes — Real Photo to Crimson Flame Journey"
      className="relative h-screen w-full overflow-hidden bg-[#020204]"
    >
      {/* Layer 1: Hanen's exact real eye photo (both eyes, zero ASCII, natural blink + pupil zoom) */}
      <canvas ref={photoCanvasRef} className="fixed inset-0 block h-full w-full" />

      {/* Layer 2: Inside-pupil Crimson Flame ASCII igniting directly inside her pupil -> Crimson ASCII Heart */}
      <canvas ref={asciiCanvasRef} className="pointer-events-none fixed inset-0 block h-full w-full" />
    </section>
  );
};
