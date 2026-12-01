/**
 * ============================================================================
 * CRIMSON FLAME ASCII ENGINE — High-Definition Edition
 * ============================================================================
 * Renders razor-sharp, high-density pitch-black monospace ASCII art at 60fps:
 *  - BOTH of Hanen's real eyes side-by-side (sharpened + contrast-enhanced)
 *  - Synchronized ASCII eyelid blinks on both eyes
 *  - Smooth camera pan + exponential zoom straight into her pupil
 *  - Incandescent Crimson Flame plasma igniting inside her pupil
 *  - Crisp high-contrast 3D-shaded Crimson ASCII Heart
 *  - Unmistakable multi-whorl Blooming Crimson ASCII Rose with emerald stem & leaves
 */

export const CRIMSON_ASCII_RAMP = ' .,:;-=+*#%@';

export interface AsciiGridMetrics {
  viewW: number;
  viewH: number;
  cols: number;
  rows: number;
  cellW: number;
  cellH: number;
  fontSize: number;
  minDim: number;
  cx: number;
  cy: number;
  /** Half-width in pixels for the wide 2-eye strip so BOTH eyes fit cleanly on mobile & desktop */
  eyeHalfW: number;
}

export interface RgbResult {
  lum: number; // 0..1 character density
  r: number;
  g: number;
  b: number;
}

export interface EyeSocketSpec {
  /** Normalized position (0..1) inside the full 2-eye texture */
  nx: number;
  ny: number;
  /** Normalized radii relative to texture width */
  pupilR: number;
  irisR: number;
  lidRx: number;
  lidRy: number;
}

export interface HanenBothEyesTexture {
  width: number;
  height: number;
  aspect: number; // width / height (~2.45)
  data: Uint8ClampedArray;
  leftEye: EyeSocketSpec;
  rightEye: EyeSocketSpec;
}

export function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Fast deterministic 2D value noise for organic flame turbulence & iris fibers */
function hash2(ix: number, iy: number): number {
  const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

export function valueNoise2D(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);

  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);

  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

/** 3-octave animated fBM for swirling Crimson Flame plasma */
export function fbmFlame(x: number, y: number, time: number): number {
  let v = 0;
  let amp = 0.55;
  let freq = 1.0;
  let px = x;
  let py = y;
  for (let i = 0; i < 3; i++) {
    v += amp * valueNoise2D(px * freq + time * (0.45 + i * 0.2), py * freq + time * (1.25 + i * 0.45));
    const nx = px * 0.8 - py * 0.6;
    const ny = px * 0.6 + py * 0.8;
    px = nx;
    py = ny;
    freq *= 2.04;
    amp *= 0.5;
  }
  return v;
}

/**
 * Computes high-density, razor-sharp ASCII grid metrics so BOTH eyes, the Crimson Heart,
 * and every petal of the Blooming Rose render with crystal clarity on mobile & desktop.
 */
export function computeAsciiGridMetrics(viewW: number, viewH: number): AsciiGridMetrics {
  const isNarrow = viewW < 640;
  // Tight crisp cell spacing matching the dense Python terminal look
  const targetCellW = isNarrow ? 4.2 : 5.8;
  const targetCellH = isNarrow ? 6.4 : 8.6;

  const cols = Math.max(92, Math.min(224, Math.floor(viewW / targetCellW)));
  const rows = Math.max(62, Math.min(114, Math.floor(viewH / targetCellH)));

  const cellW = viewW / cols;
  const cellH = viewH / rows;
  const fontSize = Math.max(5.8, Math.min(9.4, cellH * 0.88));
  const eyeHalfW = Math.min(viewW * 0.47, viewH * 0.92);

  return {
    viewW,
    viewH,
    cols,
    rows,
    cellW,
    cellH,
    fontSize,
    minDim: Math.min(viewW, viewH),
    cx: viewW * 0.5,
    cy: viewH * 0.5,
    eyeHalfW,
  };
}

/**
 * Applies a 3x3 unsharp-mask sharpening kernel directly to RGBA pixel data
 * so Hanen's eyelashes, sclera boundaries, and iris edges render razor-sharp in ASCII.
 */
function sharpenRgbaBuffer(data: Uint8ClampedArray, w: number, h: number, strength: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(data.length);
  out.set(data);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = (y * w + x) * 4;
      const up = ((y - 1) * w + x) * 4;
      const dn = ((y + 1) * w + x) * 4;
      const lt = (y * w + (x - 1)) * 4;
      const rt = (y * w + (x + 1)) * 4;
      for (let c = 0; c < 3; c++) {
        const center = data[i + c];
        const avg = (data[up + c] + data[dn + c] + data[lt + c] + data[rt + c]) * 0.25;
        const val = center + (center - avg) * strength;
        out[i + c] = val < 0 ? 0 : val > 255 ? 255 : Math.round(val);
      }
    }
  }
  return out;
}

/**
 * Builds a sharp, high-contrast upright texture containing BOTH of Hanen's real eyes
 * side-by-side from her uploaded photo (180x508 rotated -90deg -> 508x180),
 * softly padded on top/bottom into pitch-black terminal space with calibrated eye sockets.
 */
export function buildHanenBothEyesTexture(
  img: HTMLImageElement | null,
  rotationDeg: number
): HanenBothEyesTexture {
  const texW = 520;
  const texH = 220; // Slight vertical breathing room so both eyes + upper lashes frame cleanly
  const buf = document.createElement('canvas');
  buf.width = texW;
  buf.height = texH;
  const ctx = buf.getContext('2d')!;

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, texW, texH);

  // Calibrated anatomical positions of BOTH eyes inside the 520x220 centered canvas
  // Original rotated 508x180 photo is centered vertically at yOffset = 20..200
  const leftEye: EyeSocketSpec = {
    nx: 0.222,
    ny: (20 + 0.268 * 180) / texH, // ~0.310
    pupilR: 0.032,
    irisR: 0.068,
    lidRx: 0.145,
    lidRy: 0.088,
  };

  const rightEye: EyeSocketSpec = {
    nx: 0.793,
    ny: (20 + 0.402 * 180) / texH, // ~0.420
    pupilR: 0.032,
    irisR: 0.068,
    lidRx: 0.145,
    lidRy: 0.088,
  };

  if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
    const isRot90 = Math.abs(rotationDeg) % 180 === 90;
    const rotW = isRot90 ? img.naturalHeight : img.naturalWidth; // 508
    const rotH = isRot90 ? img.naturalWidth : img.naturalHeight; // 180

    const rotCanvas = document.createElement('canvas');
    rotCanvas.width = rotW;
    rotCanvas.height = rotH;
    const rCtx = rotCanvas.getContext('2d')!;
    rCtx.translate(rotW / 2, rotH / 2);
    rCtx.rotate((rotationDeg * Math.PI) / 180);
    rCtx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);

    // Draw the full two-eye strip centered inside 520x220
    const drawW = texW;
    const drawH = (rotH / rotW) * drawW; // ~184px
    const offsetY = (texH - drawH) * 0.5; // ~18px
    ctx.drawImage(rotCanvas, 0, 0, rotW, rotH, 0, offsetY, drawW, drawH);

    // Update exact ny coordinates based on computed drawH / offsetY
    leftEye.ny = (offsetY + 0.268 * drawH) / texH;
    rightEye.ny = (offsetY + 0.402 * drawH) / texH;

    // Softly feather top, bottom, and side borders into pure black so there are NO hard rectangular box edges
    const topFade = ctx.createLinearGradient(0, offsetY, 0, offsetY + 26);
    topFade.addColorStop(0, 'rgba(0,0,0,1)');
    topFade.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = topFade;
    ctx.fillRect(0, 0, texW, offsetY + 28);

    const botY = offsetY + drawH;
    const botFade = ctx.createLinearGradient(0, botY - 30, 0, botY);
    botFade.addColorStop(0, 'rgba(0,0,0,0)');
    botFade.addColorStop(1, 'rgba(0,0,0,1)');
    ctx.fillStyle = botFade;
    ctx.fillRect(0, botY - 32, texW, texH - (botY - 32));

    const leftFade = ctx.createLinearGradient(0, 0, 38, 0);
    leftFade.addColorStop(0, 'rgba(0,0,0,1)');
    leftFade.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = leftFade;
    ctx.fillRect(0, 0, 40, texH);

    const rightFade = ctx.createLinearGradient(texW - 38, 0, texW, 0);
    rightFade.addColorStop(0, 'rgba(0,0,0,0)');
    rightFade.addColorStop(1, 'rgba(0,0,0,1)');
    ctx.fillStyle = rightFade;
    ctx.fillRect(texW - 40, 0, 40, texH);
  }

  const rawData = ctx.getImageData(0, 0, texW, texH).data;
  // Sharpen lashes, eye contours, and sclera heavily for ultra-crisp ASCII readability
  const sharpData = sharpenRgbaBuffer(rawData, texW, texH, 1.85);

  return {
    width: texW,
    height: texH,
    aspect: texW / texH,
    data: sharpData,
    leftEye,
    rightEye,
  };
}

/** Helper to check eyelid blink & enhance iris/pupil for one calibrated eye socket */
function evaluateEyeSocketEnhancement(
  dx: number,
  dy: number,
  spec: EyeSocketSpec,
  blink: number,
  zoom: number,
  flameIgnition: number,
  isTargetEye: boolean,
  time: number,
  pr: number,
  pg: number,
  pb: number,
  baseLum: number,
  baseCr: number,
  baseCg: number,
  baseCb: number,
  out: RgbResult
): boolean {
  // Check almond eyelid aperture for realistic ASCII blink
  const spanX = clamp01(Math.abs(dx) / spec.lidRx);
  const arch = Math.sqrt(Math.max(0, 1 - spanX * spanX));
  const openUpperY = -spec.lidRy * arch;
  const openLowerY = spec.lidRy * 0.92 * arch;
  const closedMidY = 0.008 * arch;

  const curUpperY = lerp(openUpperY, closedMidY - 0.004, blink);
  const curLowerY = lerp(openLowerY, closedMidY + 0.004, blink);

  const inAperture = Math.abs(dx) < spec.lidRx && dy > openUpperY && dy < openLowerY;

  if (blink > 0.015 && inAperture && (dy < curUpperY || dy > curLowerY)) {
    // Closing eyelid skin + crisp dark horizontal lash band (matches frame 00:02!)
    const edgeDist = dy < curUpperY ? curUpperY - dy : dy - curLowerY;
    const lashCrease = 1.0 - smoothstep(0.0, 0.018, edgeDist);
    const lidLum = clamp01((0.52 - lashCrease * 0.48) * (1 - spanX * 0.35));
    out.lum = lidLum;
    out.r = Math.round(lidLum * 215);
    out.g = Math.round(lidLum * 218);
    out.b = Math.round(lidLum * 228);
    return true;
  }

  const rEye = Math.hypot(dx, dy);
  if (rEye > spec.irisR * 1.12) {
    return false;
  }

  const angle = Math.atan2(dy, dx);

  if (rEye < spec.pupilR) {
    // Razor-sharp pitch-black circular pupil + bright catchlight sparkle
    const pupilEdge = smoothstep(spec.pupilR * 0.82, spec.pupilR, rEye);
    const glintDist = Math.hypot(dx + spec.pupilR * 0.32, dy + spec.pupilR * 0.32);
    const glintFade = isTargetEye ? (1 - smoothstep(1.8, 3.8, zoom)) * (1 - flameIgnition) : 1;
    const glint = (1 - smoothstep(spec.pupilR * 0.1, spec.pupilR * 0.28, glintDist)) * glintFade;
    const lum = baseLum * 0.05 * pupilEdge + glint * 0.98;
    out.lum = clamp01(lum);
    out.r = Math.round(glint * 255);
    out.g = Math.round(glint * 255);
    out.b = Math.round(glint * 255);
    return true;
  }

  // Luminous radial iris stroma fibers (keeps her iris razor-sharp even at 8x zoom!)
  const irisNorm = clamp01((rEye - spec.pupilR) / (spec.irisR - spec.pupilR));
  const limbalRing = 1.0 - smoothstep(0.74, 1.0, irisNorm) * 0.72;
  const innerCollarette = Math.exp(-Math.pow((irisNorm - 0.22) * 5.0, 2));

  const fiberA = 0.5 + 0.5 * Math.sin(angle * 48 + valueNoise2D(Math.cos(angle) * 4, Math.sin(angle) * 4) * 5.2);
  const fiberB = 0.5 + 0.5 * Math.sin(angle * 92 - irisNorm * 9.5 + 1.4);
  const cryptNoise = valueNoise2D(Math.cos(angle) * 5.5 + irisNorm * 4, Math.sin(angle) * 5.5 + time * 0.08);
  const fibers = (0.45 + 0.4 * fiberA + 0.22 * fiberB) * (0.76 + 0.36 * cryptNoise);

  const irisMask = 1 - smoothstep(spec.irisR * 0.92, spec.irisR * 1.12, rEye);
  const irisLum = clamp01((0.36 + fibers * 0.64) * limbalRing * (0.88 + innerCollarette * 0.32));

  // Crisp luminous cool-hazel / ice-silver iris matching the video's electric clarity
  let ir = (96 + fibers * 94 + innerCollarette * 65) * limbalRing;
  let ig = (162 + fibers * 84 + innerCollarette * 44) * limbalRing;
  let ib = (192 + fibers * 72 - innerCollarette * 8) * limbalRing;

  // Blend in Hanen's real hazel-green iris hue
  ir = lerp(ir, pr * 1.45, 0.22);
  ig = lerp(ig, pg * 1.45, 0.24);
  ib = lerp(ib, pb * 1.35, 0.18);

  // Crimson flame reflection illuminating the inner iris as fire ignites inside her pupil!
  if (isTargetEye && flameIgnition > 0.01) {
    const reflect = flameIgnition * (1.0 - irisNorm * 0.52);
    ir = lerp(ir, 255 * (0.7 + fibers * 0.45), reflect * 0.92);
    ig = lerp(ig, (105 + innerCollarette * 90) * fibers, reflect * 0.88);
    ib = lerp(ib, 42 * fibers, reflect * 0.92);
  }

  out.lum = clamp01(lerp(baseLum, irisLum, irisMask * 0.92));
  out.r = Math.min(255, Math.round(lerp(baseCr, ir, irisMask * 0.95)));
  out.g = Math.min(255, Math.round(lerp(baseCg, ig, irisMask * 0.95)));
  out.b = Math.min(255, Math.round(lerp(baseCb, ib, irisMask * 0.95)));
  return true;
}

/**
 * Evaluates BOTH of Hanen's real eyes together in crisp, high-contrast ASCII art!
 *
 * - At `zoom = 1, panT = 0`: BOTH eyes appear cleanly side-by-side centered on screen.
 * - Both eyes blink in unison (`blink` 0 -> 1 -> 0).
 * - As `panT -> 1` and `zoom -> 8.5`: camera pans straight onto her right eye's pupil
 *   and dives deep inside her glowing radial iris & black pupil!
 */
export function evaluateHanenBothEyesAscii(
  tex: HanenBothEyesTexture,
  ex: number, // normalized horizontal screen coord relative to eyeHalfW (-1..+1 spans the full 2-eye strip)
  ey: number, // isotropic vertical coord relative to eyeHalfW (same scale as ex so circles stay circular!)
  zoom: number,
  panT: number,
  blink: number,
  flameIgnition: number,
  time: number,
  out: RgbResult
): void {
  // Texture coordinates centered on (0.5, 0.5) in isotropic width-normalized units:
  // Full texture spans u ∈ [-0.5, +0.5], v ∈ [-0.5/aspect, +0.5/aspect]
  const targetU = tex.rightEye.nx - 0.5;
  const targetV = (tex.rightEye.ny - 0.5) / tex.aspect;

  // Camera glides smoothly from center of BOTH eyes (0, 0) straight to her right pupil (targetU, targetV)
  const camU = lerp(0, targetU, panT);
  const camV = lerp(0, targetV, panT);

  const u = camU + (ex * 0.5) / zoom;
  const v = camV + (ey * 0.5) / zoom;

  const sx = 0.5 + u;
  const sy = 0.5 + v * tex.aspect;

  if (sx < 0 || sx >= 1 || sy < 0 || sy >= 1) {
    out.lum = 0;
    out.r = 0;
    out.g = 0;
    out.b = 0;
    return;
  }

  const px = Math.min(tex.width - 1, Math.max(0, Math.floor(sx * tex.width)));
  const py = Math.min(tex.height - 1, Math.max(0, Math.floor(sy * tex.height)));
  const idx = (py * tex.width + px) * 4;
  const pr = tex.data[idx];
  const pg = tex.data[idx + 1];
  const pb = tex.data[idx + 2];

  // High-contrast S-curve luminance so her sclera, skin, and dark lashes read with razor clarity!
  const rawGray = (0.299 * pr + 0.587 * pg + 0.114 * pb) / 255;
  const stretched = clamp01((rawGray - 0.08) * 1.38);
  // Crisp S-curve boost
  const lum = stretched * stretched * (3 - 2 * stretched) * 0.55 + stretched * 0.45;

  // Crisp cool-ivory / silver-white monochrome shading for lashes & skin (matches video 00:01)
  const cr = Math.min(255, lerp(lum * 238, pr * 1.12, 0.25));
  const cg = Math.min(255, lerp(lum * 242, pg * 1.12, 0.25));
  const cb = Math.min(255, lerp(lum * 252, pb * 1.15, 0.28));

  // Check Left Eye socket
  const ldx = sx - tex.leftEye.nx;
  const ldy = (sy - tex.leftEye.ny) / tex.aspect;
  if (Math.abs(ldx) < tex.leftEye.lidRx * 1.05 && Math.abs(ldy) < tex.leftEye.lidRy * 1.1) {
    if (
      evaluateEyeSocketEnhancement(
        ldx,
        ldy,
        tex.leftEye,
        blink,
        zoom,
        0,
        false,
        time,
        pr,
        pg,
        pb,
        lum,
        cr,
        cg,
        cb,
        out
      )
    ) {
      return;
    }
  }

  // Check Right Eye socket (zoom target)
  const rdx = sx - tex.rightEye.nx;
  const rdy = (sy - tex.rightEye.ny) / tex.aspect;
  if (Math.abs(rdx) < tex.rightEye.lidRx * 1.05 && Math.abs(rdy) < tex.rightEye.lidRy * 1.1) {
    if (
      evaluateEyeSocketEnhancement(
        rdx,
        rdy,
        tex.rightEye,
        blink,
        zoom,
        flameIgnition,
        true,
        time,
        pr,
        pg,
        pb,
        lum,
        cr,
        cg,
        cb,
        out
      )
    ) {
      return;
    }
  }

  out.lum = clamp01(lum);
  out.r = Math.round(cr);
  out.g = Math.round(cg);
  out.b = Math.round(cb);
}

/**
 * Evaluates the blazing swirling "Crimson Flame" sphere inside her pupil (frames 00:04 – 00:08).
 */
export function evaluateCrimsonFlameOrb(
  ux: number,
  uy: number,
  radius: number,
  intensity: number,
  time: number,
  out: RgbResult
): void {
  if (intensity <= 0.005 || radius <= 0.01) {
    out.lum = 0;
    out.r = 0;
    out.g = 0;
    out.b = 0;
    return;
  }

  const nx = ux / radius;
  const ny = uy / radius;
  const dist = Math.hypot(nx, ny);
  if (dist > 1.45) {
    out.lum = 0;
    out.r = 0;
    out.g = 0;
    out.b = 0;
    return;
  }

  const n1 = fbmFlame(nx * 2.2, ny * 2.2 + 0.6, time * 1.5);
  const n2 = fbmFlame(nx * 3.9 - 1.4, ny * 3.9 + 2.2, time * 2.15);

  const warpedDist = dist - (n1 - 0.45) * 0.34 - (n2 - 0.5) * 0.14;
  const coreMask = 1.0 - smoothstep(0.16, 1.1, warpedDist);

  if (coreMask <= 0.01) {
    out.lum = 0;
    out.r = 0;
    out.g = 0;
    out.b = 0;
    return;
  }

  const heat = clamp01((coreMask * 1.2 + (n1 - 0.3) * 0.52) * intensity);

  let r = 0;
  let g = 0;
  let b = 0;

  if (heat < 0.34) {
    const t = heat / 0.34;
    r = lerp(65, 220, t);
    g = lerp(6, 28, t);
    b = lerp(14, 38, t);
  } else if (heat < 0.68) {
    const t = (heat - 0.34) / 0.34;
    r = lerp(220, 255, t);
    g = lerp(28, 142, t);
    b = lerp(38, 48, t);
  } else {
    const t = (heat - 0.68) / 0.32;
    r = 255;
    g = lerp(142, 248, t);
    b = lerp(48, 210, t);
  }

  out.lum = clamp01(heat * 1.12);
  out.r = Math.round(r);
  out.g = Math.round(g);
  out.b = Math.round(b);
}

/**
 * Evaluates a razor-sharp, high-contrast 3D-shaded "Crimson Flame" ASCII Heart (frame 00:11!).
 * Features crisp sculpted outer contours, glowing concentric ruby bands, and subtle ember sparks.
 */
export function evaluateCrimsonAsciiHeart(
  ux: number,
  uy: number,
  time: number,
  scale: number,
  energyBoost: number,
  out: RgbResult
): void {
  // Subtle organic heartbeat lub-dub
  const beatCycle = (time * 1.12) % 1.0;
  const lub = Math.exp(-Math.pow((beatCycle - 0.16) * 14, 2)) * 0.055;
  const dub = Math.exp(-Math.pow((beatCycle - 0.34) * 16, 2)) * 0.032;
  const s = scale * (1 + lub + dub);

  const x = ux / (0.86 * s);
  const y = -(uy + 0.07 * s) / (0.84 * s);

  if (Math.abs(x) > 1.75 || Math.abs(y) > 1.75) {
    out.lum = 0;
    out.r = 0;
    out.g = 0;
    out.b = 0;
    return;
  }

  const a = x * x + y * y - 1.0;
  const f = a * a * a - x * x * y * y * y;

  if (f > 0) {
    if (f > 0.42) {
      const sparkNoise = valueNoise2D(ux * 9.5, uy * 9.5 + time * 1.8);
      if (sparkNoise > 0.885 && Math.hypot(ux, uy) < 1.6) {
        const sp = (sparkNoise - 0.885) / 0.115;
        out.lum = sp * 0.55;
        out.r = Math.round(235 + sp * 20);
        out.g = Math.round(45 + sp * 75);
        out.b = Math.round(78 + sp * 55);
        return;
      }
      out.lum = 0;
      out.r = 0;
      out.g = 0;
      out.b = 0;
      return;
    }

    // Crisp luminous crimson outline glow hugging the exact heart silhouette
    const halo = Math.exp(-f * 10.5);
    out.lum = clamp01(halo * 0.65 * (1 + energyBoost * 0.4));
    out.r = Math.round(235 * halo + 20 * energyBoost);
    out.g = Math.round(28 * halo + 45 * energyBoost);
    out.b = Math.round(62 * halo + 38 * energyBoost);
    return;
  }

  // Inside the heart: sharp sculpted 3D contours + vivid glowing concentric bands (frame 00:11!)
  const interior = clamp01(-f / 1.05);
  const dome = Math.pow(interior, 0.34);

  // Crisp bright outer edge ridge so the heart silhouette reads instantaneously!
  const edgeRim = Math.exp(-interior * 11.0) * 0.58;
  // Concentric luminous waves echoing the iconic Crimson Flame contour rings
  const ripple = 0.5 + 0.5 * Math.sin(dome * 24.0 - time * 3.1);
  const sharpRipple = Math.pow(ripple, 1.4) * 0.24;
  const flameTex = fbmFlame(x * 2.5, y * 2.5, time * 1.05);

  const lobeSpec =
    Math.exp(-Math.pow((x + 0.48) * 2.6, 2) - Math.pow((y - 0.42) * 2.6, 2)) * 0.48 +
    Math.exp(-Math.pow((x - 0.48) * 2.6, 2) - Math.pow((y - 0.42) * 2.6, 2)) * 0.38;

  const intensity = clamp01(
    0.24 + dome * 0.56 + sharpRipple + edgeRim + (flameTex - 0.45) * 0.18 + lobeSpec + energyBoost * 0.45
  );

  let r = lerp(145, 255, clamp01(intensity * 1.25));
  let g = lerp(10, 96, Math.pow(intensity, 1.35)) + lobeSpec * 95 + edgeRim * 55 + energyBoost * 135;
  let b = lerp(34, 136, Math.pow(intensity, 1.4)) + lobeSpec * 78 + edgeRim * 62 + energyBoost * 85;

  if (energyBoost > 0.05) {
    const coreFlash = Math.exp(-Math.hypot(x, y) * 1.9) * energyBoost;
    r = lerp(r, 255, coreFlash);
    g = lerp(g, 238, coreFlash * 0.92);
    b = lerp(b, 195, coreFlash * 0.78);
  }

  out.lum = clamp01(intensity * 1.06);
  out.r = Math.min(255, Math.round(r));
  out.g = Math.min(255, Math.round(g));
  out.b = Math.min(255, Math.round(b));
}

/**
 * Evaluates a CRYSTAL-CLEAR, HIGH-CONTRAST 3D BLOOMING CRIMSON ASCII ROSE
 * with razor-sharp curled petal rims, dark inter-petal valleys, glowing Fibonacci bud,
 * and a graceful curved emerald ASCII stem + two veined rose leaves below!
 */
export function evaluateCrimsonAsciiRose(
  ux: number,
  uy: number,
  time: number,
  bloomT: number,
  scale: number,
  out: RgbResult
): void {
  const bloom = clamp01(bloomT);
  const easedBloom = 1 - Math.pow(1 - bloom, 3);

  // Shift rose head slightly upward (-0.14) to give graceful room for the curved green stem & leaves below!
  const x = ux / scale;
  const y = (uy + 0.14 * scale) / scale;

  const r = Math.hypot(x, y);
  const baseTheta = Math.atan2(y, x);
  const slowSpin = time * 0.16 + (1 - easedBloom) * 1.35;

  // 1. Check 5 crisp overlapping petal whorls (innermost first so inner petals overlap outer petals cleanly!)
  const whorlCount = 5;
  let hitLayer = -1;
  let petalNorm = 0; // 0 = tucked base, 1 = curled outer lip
  let petalCleftDist = 1; // 0 near vertical cleft between neighboring petals, 1 at petal center
  let layerDepth = 0;

  for (let k = 0; k < whorlCount; k++) {
    const layerDelay = k * 0.1;
    const layerOpen = smoothstep(layerDelay, Math.min(1, layerDelay + 0.54), bloom);
    if (layerOpen <= 0.01) continue;

    const petalsInRing = k === 0 ? 3 : k === 1 ? 5 : k === 2 ? 5 : k === 3 ? 6 : 7;
    const ringMaxR = (0.22 + k * 0.175) * (0.32 + 0.68 * layerOpen);
    const angleOffset = k * 1.24 + slowSpin * (1.0 - k * 0.1);

    const theta = baseTheta + angleOffset;
    const phase = ((theta * petalsInRing) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    const sinHalf = Math.sin(phase * 0.5);
    // Broad sculpted rose petal curve with crisp dark V-notch between neighboring petals
    const petalArch = Math.pow(sinHalf, 0.52);
    const outerRadius = ringMaxR * (0.64 + 0.4 * petalArch);

    if (r <= outerRadius) {
      hitLayer = k;
      const innerStart = k === 0 ? 0.0 : (0.1 + (k - 1) * 0.155) * (0.32 + 0.68 * layerOpen);
      petalNorm = clamp01((r - innerStart) / Math.max(0.05, outerRadius - innerStart));
      petalCleftDist = sinHalf;
      layerDepth = k / (whorlCount - 1);
      break;
    }
  }

  if (hitLayer >= 0) {
    // Tight glowing golden-rose Fibonacci spiral center
    if (hitLayer === 0 && r < 0.21 * (0.32 + 0.68 * easedBloom)) {
      const spiral = 0.5 + 0.5 * Math.sin(r * 44.0 - baseTheta * 3.0 - time * 2.0);
      const sharpSpiral = Math.pow(spiral, 1.5);
      const centerGlow = 1.0 - smoothstep(0.0, 0.22, r);
      const lum = clamp01(0.22 + sharpSpiral * 0.72 + centerGlow * 0.22);

      out.lum = lum;
      out.r = Math.min(255, Math.round(lerp(165, 255, lum)));
      out.g = Math.min(255, Math.round(lerp(18, 178, Math.pow(lum, 1.25)) + centerGlow * 48));
      out.b = Math.min(255, Math.round(lerp(48, 205, Math.pow(lum, 1.35)) + centerGlow * 42));
      return;
    }

    // ULTRA-CRISP 3D ROSE PETAL CONTRAST:
    // 1. Deep black-crimson crease right where each petal tucks under the inner whorl (petalNorm < 0.34)
    //    AND dark shadow line at the V-cleft between adjacent petals!
    // 2. Razor-bright curled pink-white rim highlight right along the outer lip (petalNorm ~ 0.88..1.0)!
    const rimHighlight = Math.exp(-Math.pow((petalNorm - 0.94) * 12.5, 2));
    const tuckedValley = smoothstep(0.14, 0.52, petalNorm);
    const cleftShadow = smoothstep(0.06, 0.36, petalCleftDist);
    const dirLight = 0.84 + 0.24 * Math.cos(baseTheta + 2.2);

    // Rich crimson body + blazing luminous pink-crimson curled edge so EVERY SINGLE PETAL stands out!
    const bodyLum = (0.14 + 0.54 * tuckedValley * cleftShadow) * dirLight;
    const lum = clamp01(bodyLum + rimHighlight * 0.78);

    const coreWarmth = 1.0 - layerDepth * 0.28;
    const rCol = lerp(110, 255, clamp01(lum * 1.28)) * (0.9 + 0.1 * coreWarmth);
    const gCol = lerp(6, 108, Math.pow(lum, 1.35)) + rimHighlight * 142;
    const bCol = lerp(24, 146, Math.pow(lum, 1.3)) + rimHighlight * 148;

    out.lum = lum;
    out.r = Math.min(255, Math.round(rCol));
    out.g = Math.min(255, Math.round(gCol));
    out.b = Math.min(255, Math.round(bCol));
    return;
  }

  // 2. Graceful curved emerald ASCII rose stem & two crisp veined rose leaves beneath the bloom!
  const stemOpen = smoothstep(0.32, 0.92, bloom);
  if (stemOpen > 0.02) {
    // Slender gently S-curved stem growing down from y = 0.62 -> y = 1.55
    const stemMaxY = 0.62 + 0.92 * stemOpen;
    if (y > 0.56 && y < stemMaxY) {
      const stemCurveX = Math.sin((y - 0.6) * 2.8) * 0.075;
      const distToStem = Math.abs(x - stemCurveX);
      const stemThickness = 0.048 * (1 - clamp01((y - 0.6) / 1.1) * 0.22);
      if (distToStem < stemThickness) {
        const ridge = 1 - smoothstep(0, stemThickness, distToStem);
        const lum = clamp01((0.36 + ridge * 0.58) * stemOpen);
        out.lum = lum;
        out.r = Math.round(lerp(28, 108, lum));
        out.g = Math.round(lerp(95, 232, lum));
        out.b = Math.round(lerp(54, 138, lum));
        return;
      }
    }

    // Two unmistakable sculpted pointed rose leaves branching left & right off the stem!
    const leafOpen = smoothstep(0.45, 0.98, bloom);
    if (leafOpen > 0.02 && y > 0.64 && y < 1.48) {
      const leaves = [
        { ox: 0.03, oy: 1.02, ang: -0.42, len: 0.54 }, // Right leaf pointing gently up-right
        { ox: -0.02, oy: 1.18, ang: Math.PI + 0.45, len: 0.52 }, // Left leaf pointing gently up-left
      ];
      for (let i = 0; i < leaves.length; i++) {
        const lf = leaves[i];
        const ldx = x - lf.ox;
        const ldy = y - lf.oy;
        const cosA = Math.cos(-lf.ang);
        const sinA = Math.sin(-lf.ang);
        // Local leaf coords: lx along leaf length (0..len), ly perpendicular width
        const lx = ldx * cosA - ldy * sinA;
        const ly = ldx * sinA + ldy * cosA;
        const maxLen = lf.len * leafOpen;
        if (lx > 0 && lx < maxLen) {
          const t = lx / maxLen;
          const halfWidth = 0.165 * Math.sin(t * Math.PI) * (1 - t * 0.18);
          if (Math.abs(ly) < halfWidth) {
            const vein = 1 - smoothstep(0, 0.024, Math.abs(ly));
            const edge = Math.exp(-Math.pow((Math.abs(ly) / halfWidth - 0.9) * 8, 2));
            const lum = clamp01((0.34 + vein * 0.48 + edge * 0.42) * leafOpen);
            out.lum = lum;
            out.r = Math.round(lerp(32, 128, lum));
            out.g = Math.round(lerp(115, 245, lum));
            out.b = Math.round(lerp(64, 152, lum));
            return;
          }
        }
      }
    }
  }

  // 3. Delicate glowing crimson-pink pollen sparks swirling around the blooming rose
  if (r > 0.78 && r < 1.85) {
    const spark = valueNoise2D(x * 7.6 + Math.cos(time * 0.5) * 1.1, y * 7.6 + time * 1.4);
    if (spark > 0.87) {
      const sp = (spark - 0.87) / 0.13;
      const radialFade = 1 - smoothstep(1.15, 1.85, r);
      out.lum = clamp01(sp * 0.72 * radialFade * easedBloom);
      out.r = Math.round(240 + sp * 15);
      out.g = Math.round(78 + sp * 120);
      out.b = Math.round(130 + sp * 95);
      return;
    }
  }

  out.lum = 0;
  out.r = 0;
  out.g = 0;
  out.b = 0;
}
