import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { motion } from 'motion/react';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import { detectSoftwareWebGL, scheduleAfterDraw } from '../../three/webglUtils';

interface CodedLilies3DSceneProps {
  onComplete: () => void;
}

type Vec3 = [number, number, number];

interface PointAccumulator {
  pos: number[];
  col: number[];
  size: number[];
  seed: number[];
  delay: number[];
}

interface LineAccumulator {
  pos: number[];
  col: number[];
  alpha: number[];
  seed: number[];
  delay: number[];
}

/** Deterministic PRNG so every petal speckle, fuzzy edge hair & silver thread matches consistently */
function createSeededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function norm(v: Vec3): Vec3 {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function buildBasis(axis: Vec3): { u: Vec3; v: Vec3; w: Vec3 } {
  const w = norm(axis);
  const upRef: Vec3 = Math.abs(w[1]) > 0.92 ? [1, 0, 0] : [0, 1, 0];
  const u = norm(cross(upRef, w));
  const v = norm(cross(w, u));
  return { u, v, w };
}

/**
 * Generates the exact "Who needs flowers? If u can code them!" Stargazer Lily bouquet
 * using the exact buildScene() coordinates, 3 vibrant magenta Stargazer lilies,
 * drooping wilted lily, upright green bud, 5 lance leaves, curved stems,
 * frosted white fuzzy edge hairs, and 6,000 horizontal silvery-white connecting threads (CONN).
 */
function buildCodedLiliesGeometryData() {
  const rand = createSeededRandom(20261204);
  const rnd = (a: number, b: number) => a + rand() * (b - a);

  const PTS: PointAccumulator = { pos: [], col: [], size: [], seed: [], delay: [] };
  const FUZZ: LineAccumulator = { pos: [], col: [], alpha: [], seed: [], delay: [] };
  const CONN: LineAccumulator = { pos: [], col: [], alpha: [], seed: [], delay: [] };

  const surfSamples: Vec3[] = [];
  const lightDir = norm([-0.22, 0.44, 0.87]);
  const rimLightDir = norm([0.55, -0.25, 0.78]);

  const putPoint = (
    p: Vec3,
    c: Vec3,
    size: number,
    delay: number
  ) => {
    PTS.pos.push(p[0], p[1], p[2]);
    PTS.col.push(clamp(c[0], 0, 1), clamp(c[1], 0, 1), clamp(c[2], 0, 1));
    PTS.size.push(size);
    PTS.seed.push(rand());
    PTS.delay.push(delay);
  };

  const putLine = (
    buf: LineAccumulator,
    a: Vec3,
    b: Vec3,
    colA: Vec3,
    colB: Vec3,
    alphaA: number,
    alphaB: number,
    delay: number
  ) => {
    const s = rand();
    buf.pos.push(a[0], a[1], a[2], b[0], b[1], b[2]);
    buf.col.push(
      clamp(colA[0], 0, 1), clamp(colA[1], 0, 1), clamp(colA[2], 0, 1),
      clamp(colB[0], 0, 1), clamp(colB[1], 0, 1), clamp(colB[2], 0, 1)
    );
    buf.alpha.push(alphaA, alphaB);
    buf.seed.push(s, s);
    buf.delay.push(delay, delay);
  };

  /** Curved botanical stem along a quadratic Bezier from flower base -> back -> root */
  const addStem = (c: Vec3, back: Vec3, root: Vec3, radius: number) => {
    const count = 2400;
    for (let i = 0; i < count; i++) {
      const t = rand();
      const mt = 1 - t;
      // Quadratic Bezier point
      const px = mt * mt * c[0] + 2 * mt * t * back[0] + t * t * root[0];
      const py = mt * mt * c[1] + 2 * mt * t * back[1] + t * t * root[1];
      const pz = mt * mt * c[2] + 2 * mt * t * back[2] + t * t * root[2];

      // Tangent
      const tx = 2 * mt * (back[0] - c[0]) + 2 * t * (root[0] - back[0]);
      const ty = 2 * mt * (back[1] - c[1]) + 2 * t * (root[1] - back[1]);
      const tz = 2 * mt * (back[2] - c[2]) + 2 * t * (root[2] - back[2]);
      const { u, v } = buildBasis([tx, ty, tz]);

      const ang = rand() * Math.PI * 2;
      const r = radius * (0.85 + 0.35 * (1 - t)) * (0.72 + 0.28 * Math.sqrt(rand()));
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const nx = u[0] * ca + v[0] * sa;
      const ny = u[1] * ca + v[1] * sa;
      const nz = u[2] * ca + v[2] * sa;

      const pt: Vec3 = [px + nx * r, py + ny * r, pz + nz * r];
      const ndl = clamp(dot([nx, ny, nz], lightDir) * 0.55 + 0.45, 0.2, 1.0);
      const depthFade = 0.65 + 0.35 * (1 - t);
      const col: Vec3 = [
        (0.05 + 0.14 * ndl) * depthFade,
        (0.24 + 0.36 * ndl) * depthFade,
        (0.07 + 0.12 * ndl) * depthFade,
      ];
      putPoint(pt, col, rnd(1.5, 2.5), 0.05 + (1 - t) * 0.16);
    }
  };

  /** Slender arching dark-green lily leaf */
  const addLeaf = (origin: Vec3, dir: Vec3, roll: number, len: number) => {
    const { u: bU, v: bV, w: bW } = buildBasis(dir);
    const cr = Math.cos(roll);
    const sr = Math.sin(roll);
    // Roll-rotated side and up vectors
    const side: Vec3 = [
      bU[0] * cr + bV[0] * sr,
      bU[1] * cr + bV[1] * sr,
      bU[2] * cr + bV[2] * sr,
    ];
    const up: Vec3 = [
      -bU[0] * sr + bV[0] * cr,
      -bU[1] * sr + bV[1] * cr,
      -bU[2] * sr + bV[2] * cr,
    ];

    const count = 2600;
    for (let i = 0; i < count; i++) {
      const s = Math.pow(rand(), 0.85); // along length 0..1
      const wNorm = rnd(-1, 1); // across width -1..1
      // Narrow lance-leaf width profile
      const halfW = len * 0.165 * Math.sin(Math.pow(s, 0.72) * Math.PI);
      const arch = -0.22 * len * s * s + 0.08 * len * Math.sin(s * Math.PI);
      const cup = 0.028 * len * (wNorm * wNorm) * Math.sin(s * Math.PI);

      const x = origin[0] + bW[0] * (s * len) + side[0] * (wNorm * halfW) + up[0] * (arch + cup);
      const y = origin[1] + bW[1] * (s * len) + side[1] * (wNorm * halfW) + up[1] * (arch + cup);
      const z = origin[2] + bW[2] * (s * len) + side[2] * (wNorm * halfW) + up[2] * (arch + cup);

      const midrib = 1 - smoothstep(0.0, 0.25, Math.abs(wNorm));
      const shade = 0.45 + 0.55 * (1 - s * 0.45) * (0.75 + 0.25 * Math.abs(dot(up, lightDir)));
      const tipWarm = smoothstep(0.6, 1.0, s) * 0.12;
      const col: Vec3 = [
        (0.06 + 0.18 * midrib + tipWarm) * shade,
        (0.28 + 0.34 * midrib + 0.16 * (1 - Math.abs(wNorm))) * shade,
        (0.07 + 0.10 * midrib) * shade,
      ];

      putPoint([x, y, z], col, rnd(1.5, 2.7), 0.12 + s * 0.18);
      if (rand() < 0.045) surfSamples.push([x, y, z]);
    }
  };

  /** Upright closed lime-green fluted lily bud with fine fuzzy rim hairs */
  const addBud = (center: Vec3, axis: Vec3, L: number) => {
    const { u, v, w } = buildBasis(axis);
    const count = 8200;

    for (let i = 0; i < count; i++) {
      const s = Math.pow(rand(), 0.88); // 0..1 base to pointed tip
      const theta = rand() * Math.PI * 2;
      // Plump pointed 3-sepal fluted teardrop bud
      const flute = 1 + 0.095 * Math.cos(3 * theta) + 0.04 * Math.cos(6 * theta);
      const baseR = 0.215 * L * Math.pow(Math.sin(Math.pow(s, 0.58) * Math.PI), 0.72) * flute;
      const radialFill = 0.9 + 0.1 * Math.sqrt(rand());
      const r = baseR * radialFill;

      // Slight graceful organic curve along bud axis
      const bend = 0.055 * L * Math.sin(s * Math.PI);
      const ct = Math.cos(theta);
      const st = Math.sin(theta);

      const nx = u[0] * ct + v[0] * st;
      const ny = u[1] * ct + v[1] * st;
      const nz = u[2] * ct + v[2] * st;

      const px = center[0] + w[0] * (s * L) + nx * r + u[0] * bend;
      const py = center[1] + w[1] * (s * L) + ny * r + u[1] * bend;
      const pz = center[2] + w[2] * (s * L) + nz * r + u[2] * bend;

      const ndl = clamp(dot([nx, ny, nz], lightDir) * 0.65 + 0.42, 0.18, 1.15);
      const ridge = 0.5 + 0.5 * Math.cos(3 * theta);
      const speck = rand() < 0.08 ? 0.52 : 1.0;

      // Fresh lime-chartreuse-olive green gradient
      let cr = lerp(0.18, 0.56, ndl * (0.72 + 0.28 * s)) * speck;
      let cg = lerp(0.38, 0.84, ndl * (0.76 + 0.24 * ridge)) * speck;
      let cb = lerp(0.05, 0.20, ndl * 0.8) * speck;

      // Subtle pale highlight near pointed tip & seams
      const seam = smoothstep(0.84, 1.0, Math.abs(Math.sin(1.5 * theta)));
      cr = lerp(cr, 0.72, seam * 0.22);
      cg = lerp(cg, 0.90, seam * 0.22);
      cb = lerp(cb, 0.36, seam * 0.22);

      putPoint([px, py, pz], [cr, cg, cb], rnd(1.5, 2.7), 0.22 + s * 0.25);

      if (rand() < 0.14) {
        surfSamples.push([px, py, pz]);
      }

      // Fine pale-lime/white edge fuzz hairs along bud silhouette
      if (rand() < 0.085 && s > 0.08 && s < 0.98) {
        const hairLen = rnd(0.032, 0.105) * L;
        const jx = rnd(-0.35, 0.35);
        const jy = rnd(-0.35, 0.35);
        const jz = rnd(-0.35, 0.35);
        const dirH = norm([
          nx + w[0] * 0.28 + jx,
          ny + w[1] * 0.28 + jy,
          nz + w[2] * 0.28 + jz,
        ]);
        const tip: Vec3 = [
          px + dirH[0] * hairLen,
          py + dirH[1] * hairLen,
          pz + dirH[2] * hairLen,
        ];
        putLine(
          FUZZ,
          [px, py, pz],
          tip,
          [0.74, 0.90, 0.55],
          [0.45, 0.60, 0.36],
          0.62,
          0.02,
          0.32 + s * 0.25
        );
      }
    }
  };

  /**
   * High-fidelity Oriental Stargazer Lily (or drooping wilted lily when opts.wilt === true)
   * with 6 sculpted reflexed tepals, chartreuse throat & midrib, dark burgundy papillae speckles,
   * frosted white-lavender margins, dense fuzzy hair fibers, 6 lime filaments & rust-orange anthers!
   */
  const addLily = (
    center: Vec3,
    axis: Vec3,
    L: number,
    opts?: { wilt?: boolean; n?: number; phase?: number }
  ) => {
    const wilt = Boolean(opts?.wilt);
    const totalPoints = opts?.n ?? 32000;
    const { u: bU, v: bV, w: bW } = buildBasis(axis);
    const basePhase = opts?.phase ?? 0.42;

    const petals = 6;
    const ptsPerPetal = Math.floor(totalPoints / petals);

    for (let p = 0; p < petals; p++) {
      const isInner = p % 2 === 1;
      const angle = basePhase + (p / petals) * Math.PI * 2 + rnd(-0.045, 0.045);
      const ca = Math.cos(angle);
      const sa = Math.sin(angle);

      // Radial outward vector R and sideways tangent T for this petal
      const R: Vec3 = [
        bU[0] * ca + bV[0] * sa,
        bU[1] * ca + bV[1] * sa,
        bU[2] * ca + bV[2] * sa,
      ];
      const T: Vec3 = [
        -bU[0] * sa + bV[0] * ca,
        -bU[1] * sa + bV[1] * ca,
        -bU[2] * sa + bV[2] * ca,
      ];

      // Pre-generate organic dark burgundy papillae speckles for this petal
      const spotCount = wilt ? 26 : 68;
      const spots: { u: number; v: number; ru: number; rv: number; dark: number }[] = [];
      for (let k = 0; k < spotCount; k++) {
        // Concentrate spots denser in u ∈ [0.10, 0.76], |v| < 0.72
        const su = lerp(0.09, 0.78, Math.pow(rand(), 1.15));
        const sv = rnd(-0.74, 0.74) * (1 - 0.35 * su);
        const ru = rnd(0.015, 0.036);
        const rv = rnd(0.038, 0.095);
        spots.push({ u: su, v: sv, ru, rv, dark: rnd(0.75, 1.0) });
      }

      const widthScale = (wilt ? 0.24 : isInner ? 0.345 : 0.295) * L;
      const petalLen = L * (isInner ? 1.03 : 0.97) * rnd(0.97, 1.04);
      const ruffleFreq = rnd(11.5, 15.5);
      const rufflePhase = rnd(0, Math.PI * 2);

      // Helper to evaluate a point + approx normal on this sculpted lily petal
      const evalPetal = (s: number, t: number): { pt: Vec3; nrm: Vec3; edgeDir: Vec3 } => {
        // Width envelope: narrow claw -> lush ovate mid-belly -> crisp pointed acuminate tip
        const halfWidth = widthScale * Math.pow(Math.sin(Math.pow(s, 0.68) * Math.PI), 0.76);
        const lat = t * halfWidth;

        let radialDist: number;
        let axialDist: number;
        let drds: number;
        let dzds: number;

        if (wilt) {
          // Drooping closed bell-like wilted lily petals
          radialDist = petalLen * (0.04 + 0.44 * Math.sin(s * 1.92) + 0.09 * s * s);
          axialDist = petalLen * (0.96 * s - 0.14 * Math.sin(s * Math.PI));
          drds = petalLen * (0.44 * 1.92 * Math.cos(s * 1.92) + 0.18 * s);
          dzds = petalLen * (0.96 - 0.14 * Math.PI * Math.cos(s * Math.PI));
        } else {
          // Lush open Stargazer trumpet flaring wide and reflexing backward at tips
          const flare = Math.pow(s, 0.84);
          radialDist = petalLen * (0.03 + 0.94 * flare - 0.06 * s * s * s);
          // Rises forward along flower axis out of throat, then curls gracefully back!
          const curlBack = isInner ? 0.40 : 0.48;
          axialDist = petalLen * (0.42 * Math.sin(s * 2.15) - curlBack * Math.pow(s, 2.35));
          drds = petalLen * (0.94 * 0.84 * Math.pow(Math.max(s, 0.001), -0.16) - 0.18 * s * s);
          dzds = petalLen * (0.42 * 2.15 * Math.cos(s * 2.15) - curlBack * 2.35 * Math.pow(Math.max(s, 0.001), 1.35));
        }

        // Cross-section cup, keeled central midrib, and delicate wavy petal margin
        const cup =
          (wilt ? -0.045 : 0.042) * L * (1 - t * t) * Math.sin(s * Math.PI) -
          0.028 * L * (1 - Math.abs(t)) * Math.sin(s * Math.PI);
        const ruffle =
          (wilt ? 0.015 : 0.026) *
          L *
          (t * t) *
          Math.sin(s * ruffleFreq + rufflePhase) *
          Math.sin(s * Math.PI);
        const axialTotal = axialDist + cup + ruffle;

        const px = center[0] + R[0] * radialDist + T[0] * lat + bW[0] * axialTotal;
        const py = center[1] + R[1] * radialDist + T[1] * lat + bW[1] * axialTotal;
        const pz = center[2] + R[2] * radialDist + T[2] * lat + bW[2] * axialTotal;

        // Tangent along petal length
        const dS = norm([
          R[0] * drds + bW[0] * dzds,
          R[1] * drds + bW[1] * dzds,
          R[2] * drds + bW[2] * dzds,
        ]);
        // Outward face normal (tilted slightly sideways by cross-section cup)
        const baseNrm = norm(cross(T, dS));
        const tilt = t * 0.32;
        const nrm = norm([
          baseNrm[0] + T[0] * tilt,
          baseNrm[1] + T[1] * tilt,
          baseNrm[2] + T[2] * tilt,
        ]);
        const signT = t >= 0 ? 1 : -1;
        const edgeDir = norm([
          T[0] * signT * 0.85 + dS[0] * 0.35 + nrm[0] * 0.25,
          T[1] * signT * 0.85 + dS[1] * 0.35 + nrm[1] * 0.25,
          T[2] * signT * 0.85 + dS[2] * 0.35 + nrm[2] * 0.25,
        ]);

        return { pt: [px, py, pz], nrm, edgeDir };
      };

      for (let i = 0; i < ptsPerPetal; i++) {
        // Biased sampling slightly richer near center belly & rim so frosted margins glow crisply
        const s = Math.pow(rand(), 0.90);
        let t = rnd(-1, 1);
        if (rand() < 0.16) {
          // Extra edge density for crisp frosted-white Stargazer margins
          t = (rand() < 0.5 ? -1 : 1) * rnd(0.80, 1.0);
        }

        const { pt, nrm, edgeDir } = evalPetal(s, t);
        const absT = Math.abs(t);

        // Directional velvety lighting
        const ndl = clamp(Math.abs(dot(nrm, lightDir)) * 0.72 + 0.32, 0.22, 1.12);
        const rim = clamp(Math.abs(dot(nrm, rimLightDir)), 0, 1);
        const foldShadow = 0.68 + 0.32 * smoothstep(0.0, 0.26, s);
        const microVar = rnd(0.92, 1.08);
        const shade = ndl * foldShadow * microVar;

        // Evaluate Stargazer papillae speckles
        let spotHit = 0;
        if (s > 0.07 && s < 0.82 && absT < 0.78) {
          for (let k = 0; k < spots.length; k++) {
            const sp = spots[k];
            const du = (s - sp.u) / sp.ru;
            const dv = (t - sp.v) / sp.rv;
            const d2 = du * du + dv * dv;
            if (d2 < 1.0) {
              spotHit = Math.max(spotHit, (1 - d2) * sp.dark);
            }
          }
        }

        // Raised bump on dark speckles
        if (spotHit > 0.15) {
          const bump = 0.008 * L * spotHit;
          pt[0] += nrm[0] * bump;
          pt[1] += nrm[1] * bump;
          pt[2] += nrm[2] * bump;
        }

        let cr: number;
        let cg: number;
        let cb: number;

        if (wilt) {
          // Drooping bottom-right wilted lily: muted olive-chartreuse center fading into antique dusty mauve & pale frosty rim
          const greenZone =
            (1 - smoothstep(0.08, 0.62, s)) * (1 - smoothstep(0.05, 0.58, absT)) +
            (1 - smoothstep(0.0, 0.22, absT)) * (1 - s * 0.45) * 0.75;
          const gMix = clamp(greenZone, 0, 1);

          // Base antique mauve-plum
          cr = lerp(0.56, 0.48, gMix) * shade;
          cg = lerp(0.38, 0.66, gMix) * shade;
          cb = lerp(0.45, 0.22, gMix) * shade;

          // Subtle dark olive-brown veins/spots
          if (spotHit > 0.05) {
            cr = lerp(cr, 0.16, spotHit * 0.75);
            cg = lerp(cg, 0.12, spotHit * 0.75);
            cb = lerp(cb, 0.11, spotHit * 0.75);
          }

          // Frosted silver-beige margin
          const edgeFrost = smoothstep(0.76, 0.98, absT) * 0.78;
          cr = lerp(cr, 0.84, edgeFrost);
          cg = lerp(cg, 0.82, edgeFrost);
          cb = lerp(cb, 0.80, edgeFrost);
        } else {
          // Signature Stargazer Lily vibrant magenta-crimson -> chartreuse midrib -> burgundy freckles -> frosty white rim!
          const ribWidth = lerp(0.34, 0.03, smoothstep(0.04, 0.68, s));
          const midribMask =
            (1 - smoothstep(0.0, ribWidth, absT)) * (1 - smoothstep(0.35, 0.74, s));
          const throatMask = 1 - smoothstep(0.04, 0.23, s);
          const greenMask = clamp(Math.max(midribMask * 0.92, throatMask), 0, 1);

          // Rich magenta-crimson body (slightly deeper crimson toward inner throat, neon-fuchsia across blade)
          const bodyR = lerp(0.72, 0.98, smoothstep(0.12, 0.78, s)) * shade + rim * 0.06;
          const bodyG = lerp(0.01, 0.075, smoothstep(0.25, 0.92, s)) * shade;
          const bodyB = lerp(0.26, 0.48, smoothstep(0.12, 0.85, s)) * shade + rim * 0.04;

          // Luminous chartreuse-lime throat & central midrib stripe
          const limeR = (0.64 + 0.20 * (1 - s)) * (0.72 + 0.35 * ndl);
          const limeG = (0.88 + 0.10 * (1 - s)) * (0.76 + 0.30 * ndl);
          const limeB = 0.14 * (0.7 + 0.3 * ndl);

          cr = lerp(bodyR, limeR, greenMask);
          cg = lerp(bodyG, limeG, greenMask);
          cb = lerp(bodyB, limeB, greenMask);

          // Deep velvety burgundy-maroon speckles/freckles!
          if (spotHit > 0.04) {
            const spStrength = clamp(spotHit * 1.15, 0, 0.94);
            cr = lerp(cr, 0.20 * shade, spStrength);
            cg = lerp(cg, 0.008 * shade, spStrength);
            cb = lerp(cb, 0.06 * shade, spStrength);
          }

          // Iconic frosted pale lilac-white petal edge!
          const edgeMask = smoothstep(0.74, 0.97, absT);
          const tipFrost = smoothstep(0.86, 1.0, s) * 0.45;
          const frost = clamp(Math.max(edgeMask, tipFrost) * (1 - throatMask * 0.9), 0, 1);
          cr = lerp(cr, 0.98, frost * 0.92);
          cg = lerp(cg, 0.88, frost * 0.88);
          cb = lerp(cb, 0.96, frost * 0.94);
        }

        const ptSize = wilt ? rnd(1.5, 2.5) : rnd(1.6, 2.9);
        putPoint(pt, [cr, cg, cb], ptSize, 0.24 + s * 0.44);

        // Collect surface samples for the 6,000 horizontal CONN threads
        if (rand() < (wilt ? 0.10 : 0.095)) {
          surfSamples.push(pt);
        }
      }

      // --- SIGNATURE FROSTY FUZZY RIM HAIRS AROUND EVERY PETAL EDGE ---
      const fuzzCount = wilt ? 240 : 540;
      for (let h = 0; h < fuzzCount; h++) {
        const s = rnd(0.08, 0.99);
        const sideSign = rand() < 0.5 ? -1 : 1;
        // Root on the outer frosted rim (or occasionally at the tip)
        const t = s > 0.92 ? rnd(-0.85, 0.85) : sideSign * rnd(0.84, 1.0);
        const { pt, nrm, edgeDir } = evalPetal(s, t);

        const hairLen = (wilt ? rnd(0.032, 0.105) : rnd(0.045, 0.165)) * L;
        const spread = 0.55;
        const hDir = norm([
          edgeDir[0] + nrm[0] * rnd(-0.25, 0.55) + rnd(-spread, spread),
          edgeDir[1] + nrm[1] * rnd(-0.25, 0.55) + rnd(-spread, spread),
          edgeDir[2] + nrm[2] * rnd(-0.25, 0.55) + rnd(-spread, spread),
        ]);
        const tip: Vec3 = [
          pt[0] + hDir[0] * hairLen,
          pt[1] + hDir[1] * hairLen,
          pt[2] + hDir[2] * hairLen,
        ];

        if (wilt) {
          putLine(
            FUZZ,
            pt,
            tip,
            [0.86, 0.84, 0.82],
            [0.52, 0.50, 0.52],
            0.55,
            0.02,
            0.40 + s * 0.35
          );
        } else {
          putLine(
            FUZZ,
            pt,
            tip,
            [0.98, 0.90, 0.97],
            [0.82, 0.72, 0.86],
            0.78,
            0.015,
            0.42 + s * 0.38
          );
        }
      }
    }

    // --- 6 CURVED LIME-GREEN FILAMENTS + PLUMP RUST-ORANGE ANTHERS + CENTRAL PISTIL ---
    if (!wilt) {
      const stamenCount = 6;
      for (let k = 0; k < stamenCount; k++) {
        const ang = basePhase + 0.25 + (k / stamenCount) * Math.PI * 2 + rnd(-0.12, 0.12);
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        const R: Vec3 = [
          bU[0] * ca + bV[0] * sa,
          bU[1] * ca + bV[1] * sa,
          bU[2] * ca + bV[2] * sa,
        ];
        const T: Vec3 = [
          -bU[0] * sa + bV[0] * ca,
          -bU[1] * sa + bV[1] * ca,
          -bU[2] * sa + bV[2] * ca,
        ];

        const filLen = L * rnd(0.56, 0.72);
        const flareAmt = L * rnd(0.24, 0.38);

        // Filament point tube
        const filPts = 280;
        let tipPos: Vec3 = [...center];
        let tipTan: Vec3 = [...bW];
        for (let i = 0; i < filPts; i++) {
          const s = i / (filPts - 1);
          // Arching outward smoothly from bright lime throat
          const axD = filLen * (0.94 * s - 0.14 * s * s);
          const radD = flareAmt * Math.pow(s, 1.45);
          const rTube = 0.014 * L * (1 - 0.35 * s);
          const a = rand() * Math.PI * 2;
          const ox = (R[0] * Math.cos(a) + T[0] * Math.sin(a)) * rTube;
          const oy = (R[1] * Math.cos(a) + T[1] * Math.sin(a)) * rTube;
          const oz = (R[2] * Math.cos(a) + T[2] * Math.sin(a)) * rTube;

          const p: Vec3 = [
            center[0] + bW[0] * axD + R[0] * radD + ox,
            center[1] + bW[1] * axD + R[1] * radD + oy,
            center[2] + bW[2] * axD + R[2] * radD + oz,
          ];
          if (i === filPts - 1) {
            tipPos = [
              center[0] + bW[0] * axD + R[0] * radD,
              center[1] + bW[1] * axD + R[1] * radD,
              center[2] + bW[2] * axD + R[2] * radD,
            ];
            tipTan = norm([
              bW[0] * (0.94 - 0.28) + R[0] * 1.45 * (flareAmt / filLen),
              bW[1] * (0.94 - 0.28) + R[1] * 1.45 * (flareAmt / filLen),
              bW[2] * (0.94 - 0.28) + R[2] * 1.45 * (flareAmt / filLen),
            ]);
          }

          // Bright lime-chartreuse filament
          const col: Vec3 = [
            lerp(0.58, 0.76, s),
            lerp(0.88, 0.96, s),
            lerp(0.14, 0.24, s),
          ];
          putPoint(p, col, rnd(1.6, 2.4), 0.38 + s * 0.34);
        }

        // Plump T-perched burnt-orange / rust-cinnamon pollen anther!
        const anthAxis = norm([
          T[0] * 0.72 + R[0] * rnd(-0.35, 0.35) + bW[0] * rnd(-0.3, 0.3),
          T[1] * 0.72 + R[1] * rnd(-0.35, 0.35) + bW[1] * rnd(-0.3, 0.3),
          T[2] * 0.72 + R[2] * rnd(-0.35, 0.35) + bW[2] * rnd(-0.3, 0.3),
        ]);
        const { u: aU, v: aV } = buildBasis(anthAxis);
        const anthHalfLen = L * rnd(0.085, 0.115);
        const anthRad = L * rnd(0.028, 0.036);

        for (let j = 0; j < 420; j++) {
          const uA = rnd(-1, 1);
          const phi = rand() * Math.PI * 2;
          const profile = Math.sqrt(Math.max(0.08, 1 - uA * uA * 0.82));
          const rr = anthRad * profile * (0.55 + 0.45 * Math.sqrt(rand()));
          // Slight kidney curve
          const bend = -0.015 * L * (uA * uA);
          const nx = aU[0] * Math.cos(phi) + aV[0] * Math.sin(phi);
          const ny = aU[1] * Math.cos(phi) + aV[1] * Math.sin(phi);
          const nz = aU[2] * Math.cos(phi) + aV[2] * Math.sin(phi);

          const px = tipPos[0] + anthAxis[0] * (uA * anthHalfLen) + nx * rr + tipTan[0] * bend;
          const py = tipPos[1] + anthAxis[1] * (uA * anthHalfLen) + ny * rr + tipTan[1] * bend;
          const pz = tipPos[2] + anthAxis[2] * (uA * anthHalfLen) + nz * rr + tipTan[2] * bend;

          const lit = clamp(dot([nx, ny, nz], lightDir) * 0.55 + 0.58, 0.28, 1.15);
          const grain = rnd(0.84, 1.14);
          // Rich rust-orange / burnt-sienna pollen tones
          const col: Vec3 = [
            0.78 * lit * grain,
            0.34 * lit * grain,
            0.055 * lit * grain,
          ];
          putPoint([px, py, pz], col, rnd(1.8, 3.0), 0.62 + rand() * 0.18);
        }
      }

      // Central lime-green pistil + 3-lobed stigma
      const pistilLen = L * 0.72;
      for (let i = 0; i < 320; i++) {
        const s = i / 319;
        const isStigma = s > 0.89;
        const rTube = isStigma ? 0.032 * L : 0.019 * L * (1 - 0.25 * s);
        const a = rand() * Math.PI * 2;
        const ox = (bU[0] * Math.cos(a) + bV[0] * Math.sin(a)) * rTube;
        const oy = (bU[1] * Math.cos(a) + bV[1] * Math.sin(a)) * rTube;
        const oz = (bU[2] * Math.cos(a) + bV[2] * Math.sin(a)) * rTube;
        const p: Vec3 = [
          center[0] + bW[0] * (s * pistilLen) + ox,
          center[1] + bW[1] * (s * pistilLen) + oy,
          center[2] + bW[2] * (s * pistilLen) + oz,
        ];
        const col: Vec3 = isStigma ? [0.68, 0.84, 0.34] : [0.50, 0.84, 0.14];
        putPoint(p, col, rnd(1.7, 2.6), 0.36 + s * 0.32);
      }
    }
  };

  // =========================================================================
  // EXACT buildScene() FROM USER'S REFERENCE CODE SCREENSHOT!
  // =========================================================================
  const F: { c: Vec3; a: Vec3; L: number; phase: number }[] = [
    { c: [-0.52,  0.80, 0.00], a: [-0.72,  0.28, 0.63], L: 1.05, phase: 0.38 },
    { c: [ 0.52,  0.18, 0.28], a: [ 0.30,  0.02, 0.95], L: 1.12, phase: 0.48 },
    { c: [-0.60, -0.85, 0.12], a: [-0.42, -0.50, 0.75], L: 1.00, phase: 0.55 },
  ];
  const wilt = { c: [0.78, -0.80, -0.10] as Vec3, a: [0.22, -0.95, 0.20] as Vec3, L: 0.68 };
  const bud = { c: [0.34, 1.20, -0.30] as Vec3, a: [0.25, 0.95, 0.15] as Vec3, L: 0.72 };
  const root: Vec3 = [0.05, -2.35, -0.55];

  for (const f of [...F, wilt, bud]) {
    const ax = norm(f.a);
    const back: Vec3 = [
      f.c[0] - ax[0] * 0.7,
      f.c[1] - ax[1] * 0.7,
      f.c[2] - ax[2] * 0.7,
    ];
    addStem(f.c, back, root, 0.032);
  }

  addLeaf([0.05,  0.75, -0.30], [ 0.20, 0.90, 0.30], 0.30, 0.90);
  addLeaf([0.10, -0.20, -0.30], [-0.10, 0.90, 0.30], 2.60, 0.85);
  addLeaf([0.20, -0.50, -0.35], [ 0.50, 0.70, 0.30], 0.00, 0.95);
  addLeaf([0.10, -1.10, -0.40], [-0.30, 0.60, 0.40], 3.30, 0.80);
  addLeaf([0.55,  0.90, -0.40], [ 0.60, 0.60, 0.20], 0.40, 0.70);

  addBud(bud.c, bud.a, bud.L);
  addLily(wilt.c, wilt.a, wilt.L, { wilt: true, n: 9000, phase: 0.25 });
  for (const f of F) {
    addLily(f.c, f.a, f.L, { phase: f.phase });
  }

  // Exact horizontal silvery-white connecting lines (CONN) with bh = 0.022 & made < 6000!
  const bins = new Map<number, number[]>();
  const bh = 0.022;
  for (let i = 0; i < surfSamples.length; i++) {
    const k = Math.floor(surfSamples[i][1] / bh);
    let arr = bins.get(k);
    if (!arr) {
      arr = [];
      bins.set(k, arr);
    }
    arr.push(i);
  }

  let made = 0;
  let guard = 0;
  while (made < 6000 && guard++ < 200000) {
    const a = surfSamples[(rand() * surfSamples.length) | 0];
    const row = bins.get(
      Math.floor(a[1] / bh) + (rand() < 0.5 ? 0 : rand() < 0.5 ? -1 : 1)
    );
    if (!row || row.length === 0) continue;
    const b = surfSamples[row[(rand() * row.length) | 0]];
    const dx = Math.abs(a[0] - b[0]);
    if (dx < 0.25 || dx > 1.3) continue;
    const z = Math.min(a[2], b[2]) - rnd(0.2, 0.5);
    const g = rnd(0.25, 0.65);
    const col: Vec3 = [g, g * 0.95, g * 0.93];
    const alpha = rnd(0.11, 0.28);
    putLine(
      CONN,
      [a[0], a[1], z],
      [b[0], b[1], z],
      col,
      col,
      alpha,
      alpha,
      0.45 + rand() * 0.42
    );
    made++;
  }

  return { PTS, FUZZ, CONN };
}

/**
 * SCENE 5 — "Who needs flowers? If u can code them!"
 * Exact 3D WebGL generative Stargazer Lily bouquet on pitch-black void.
 */
export const CodedLilies3DScene: React.FC<CodedLilies3DSceneProps> = ({ onComplete }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [showCaption, setShowCaption] = useState(true);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = Math.max(1, container.clientWidth || window.innerWidth);
    const height = Math.max(1, container.clientHeight || window.innerHeight);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000000);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 40);
    const updateCameraDistance = (w: number, h: number) => {
      const aspect = w / Math.max(1, h);
      camera.aspect = aspect;
      // Frame portrait mobile tightly edge-to-edge like the reference, and desktop cleanly centered
      const targetZ = aspect < 0.85 ? 5.15 / Math.max(aspect * 1.48, 0.68) : 5.35;
      camera.position.set(0, 0.04, targetZ);
      camera.lookAt(0, 0.02, 0);
      camera.updateProjectionMatrix();
    };
    updateCameraDistance(width, height);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.setClearColor(0x000000, 1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const pixelRatio = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    // Build exact procedural Stargazer Lily bouquet geometry
    const { PTS, FUZZ, CONN } = buildCodedLiliesGeometryData();

    const bouquetGroup = new THREE.Group();
    scene.add(bouquetGroup);

    // 1. Main Bouquet Point Cloud (3 Lilies + Wilted Lily + Bud + 5 Leaves + 5 Stems)
    const pointsGeo = new THREE.BufferGeometry();
    pointsGeo.setAttribute('position', new THREE.Float32BufferAttribute(PTS.pos, 3));
    pointsGeo.setAttribute('aColor', new THREE.Float32BufferAttribute(PTS.col, 3));
    pointsGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(PTS.size, 1));
    pointsGeo.setAttribute('aSeed', new THREE.Float32BufferAttribute(PTS.seed, 1));
    pointsGeo.setAttribute('aDelay', new THREE.Float32BufferAttribute(PTS.delay, 1));

    const pointsMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uBloom: { value: 0 },
        uPixelRatio: { value: pixelRatio },
        uScale: { value: Math.max(height * 0.0145, 7.2) },
      },
      vertexShader: `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aSeed;
        attribute float aDelay;

        uniform float uTime;
        uniform float uBloom;
        uniform float uPixelRatio;
        uniform float uScale;

        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          float p = clamp((uBloom - aDelay * 0.55) / 0.45, 0.0, 1.0);
          float ease = 1.0 - pow(1.0 - p, 3.0);

          vec3 pos = position;

          // Organic bloom unfold from root/center
          vec3 origin = vec3(0.0, -0.35, -0.45);
          pos = mix(origin, pos, ease);

          // Gentle living botanical breeze sway
          float swayAmt = max(0.0, pos.y + 1.85) * 0.011;
          pos.x += sin(uTime * 0.72 + pos.y * 1.35 + aSeed * 1.4) * swayAmt;
          pos.y += cos(uTime * 0.58 + pos.x * 1.25 + aSeed * 1.1) * swayAmt * 0.55;
          pos.z += sin(uTime * 0.64 + pos.x * 1.5 - pos.y * 0.9) * swayAmt * 0.7;

          vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
          gl_Position = projectionMatrix * mvPosition;

          float depthScale = uScale / max(1.0, -mvPosition.z);
          gl_PointSize = clamp(aSize * uPixelRatio * depthScale * (0.35 + 0.65 * ease), 1.2, 18.0);

          vColor = aColor;
          vAlpha = smoothstep(0.0, 0.25, ease);
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          vec2 c = gl_PointCoord - vec2(0.5);
          float d = length(c);
          if (d > 0.5) discard;
          float soft = smoothstep(0.5, 0.14, d);
          gl_FragColor = vec4(vColor, soft * vAlpha);
        }
      `,
      transparent: true,
      depthTest: true,
      depthWrite: true,
    });

    const pointsMesh = new THREE.Points(pointsGeo, pointsMat);
    pointsMesh.renderOrder = 2;
    bouquetGroup.add(pointsMesh);

    // 2. Frosted White Fuzzy Rim Hairs (LineSegments)
    const fuzzGeo = new THREE.BufferGeometry();
    fuzzGeo.setAttribute('position', new THREE.Float32BufferAttribute(FUZZ.pos, 3));
    fuzzGeo.setAttribute('aColor', new THREE.Float32BufferAttribute(FUZZ.col, 3));
    fuzzGeo.setAttribute('aAlpha', new THREE.Float32BufferAttribute(FUZZ.alpha, 1));
    fuzzGeo.setAttribute('aSeed', new THREE.Float32BufferAttribute(FUZZ.seed, 1));
    fuzzGeo.setAttribute('aDelay', new THREE.Float32BufferAttribute(FUZZ.delay, 1));

    const createLineShaderMat = (isConn: boolean) =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uBloom: { value: 0 },
        },
        vertexShader: `
          attribute vec3 aColor;
          attribute float aAlpha;
          attribute float aSeed;
          attribute float aDelay;

          uniform float uTime;
          uniform float uBloom;

          varying vec3 vColor;
          varying float vAlpha;

          void main() {
            float p = clamp((uBloom - aDelay * 0.55) / 0.45, 0.0, 1.0);
            float ease = 1.0 - pow(1.0 - p, 3.0);

            vec3 pos = position;
            vec3 origin = vec3(0.0, -0.35, -0.45);
            pos = mix(origin, pos, ease);

            float swayAmt = max(0.0, pos.y + 1.85) * ${isConn ? '0.007' : '0.012'};
            pos.x += sin(uTime * 0.72 + pos.y * 1.35 + aSeed * 1.4) * swayAmt;
            pos.y += cos(uTime * 0.58 + pos.x * 1.25 + aSeed * 1.1) * swayAmt * 0.55;
            pos.z += sin(uTime * 0.64 + pos.x * 1.5 - pos.y * 0.9) * swayAmt * 0.7;

            gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
            vColor = aColor;
            vAlpha = aAlpha * smoothstep(0.05, 0.85, ease);
          }
        `,
        fragmentShader: `
          varying vec3 vColor;
          varying float vAlpha;

          void main() {
            gl_FragColor = vec4(vColor, vAlpha);
          }
        `,
        transparent: true,
        depthTest: true,
        depthWrite: false,
        blending: isConn ? THREE.AdditiveBlending : THREE.NormalBlending,
      });

    const fuzzMat = createLineShaderMat(false);
    const fuzzLines = new THREE.LineSegments(fuzzGeo, fuzzMat);
    fuzzLines.renderOrder = 3;
    bouquetGroup.add(fuzzLines);

    // 3. 6,000 Horizontal Silvery-White Connecting Threads (CONN)
    const connGeo = new THREE.BufferGeometry();
    connGeo.setAttribute('position', new THREE.Float32BufferAttribute(CONN.pos, 3));
    connGeo.setAttribute('aColor', new THREE.Float32BufferAttribute(CONN.col, 3));
    connGeo.setAttribute('aAlpha', new THREE.Float32BufferAttribute(CONN.alpha, 1));
    connGeo.setAttribute('aSeed', new THREE.Float32BufferAttribute(CONN.seed, 1));
    connGeo.setAttribute('aDelay', new THREE.Float32BufferAttribute(CONN.delay, 1));

    const connMat = createLineShaderMat(true);
    const connLines = new THREE.LineSegments(connGeo, connMat);
    connLines.renderOrder = 1;
    bouquetGroup.add(connLines);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Gentle interactive drag-to-orbit + subtle pointer parallax
    let isDragging = false;
    let lastX = 0;
    let lastY = 0;
    let targetRotY = 0;
    let targetRotX = 0;
    let currentRotY = 0;
    let currentRotX = 0;
    let pointerParallaxX = 0;
    let pointerParallaxY = 0;

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      pointerParallaxX = nx * 0.085;
      pointerParallaxY = ny * 0.055;

      if (!isDragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      targetRotY = clamp(targetRotY + dx * 0.006, -0.78, 0.78);
      targetRotX = clamp(targetRotX + dy * 0.005, -0.42, 0.42);
    };

    const onPointerUp = () => {
      isDragging = false;
    };

    const onResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth || window.innerWidth);
      const h = Math.max(1, container.clientHeight || window.innerHeight);
      updateCameraDistance(w, h);
      renderer.setSize(w, h);
      pointsMat.uniforms.uScale.value = Math.max(h * 0.0145, 7.2);
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    window.addEventListener('resize', onResize);

    let cancelled = false;
    let frameId = 0;
    let lastNow = performance.now();
    const startNow = lastNow;
    setIsReady(true);

    const tick = () => {
      if (cancelled) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastNow) / 1000);
      lastNow = now;
      const elapsed = (now - startNow) / 1000;

      // Smooth 1.9s bloom-in unfold on arrival
      const bloomT = clamp(elapsed / 1.85, 0, 1);
      pointsMat.uniforms.uTime.value = elapsed;
      pointsMat.uniforms.uBloom.value = bloomT;
      fuzzMat.uniforms.uTime.value = elapsed;
      fuzzMat.uniforms.uBloom.value = bloomT;
      connMat.uniforms.uTime.value = elapsed;
      connMat.uniforms.uBloom.value = bloomT;

      // Gentle alive idle float combined with damped user drag rotation
      const idleYaw = Math.sin(elapsed * 0.36) * 0.055;
      const idlePitch = Math.cos(elapsed * 0.28) * 0.025;
      const goalY = targetRotY + pointerParallaxX + idleYaw;
      const goalX = targetRotX + pointerParallaxY + idlePitch;

      currentRotY = THREE.MathUtils.damp(currentRotY, goalY, 5.2, dt);
      currentRotX = THREE.MathUtils.damp(currentRotX, goalX, 5.2, dt);

      bouquetGroup.rotation.y = currentRotY;
      bouquetGroup.rotation.x = currentRotX;

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        scheduleAfterDraw(renderer, tick, (id) => {
          frameId = id;
        });
      } else {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    frameId = window.requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('resize', onResize);

      pointsGeo.dispose();
      pointsMat.dispose();
      fuzzGeo.dispose();
      fuzzMat.dispose();
      connGeo.dispose();
      connMat.dispose();
      renderer.dispose();

      if (dom.parentNode === container) {
        container.removeChild(dom);
      }
    };
  }, []);

  return (
    <section
      aria-label="Coded Stargazer Lilies Bouquet"
      className="relative h-screen w-full overflow-hidden bg-black select-none"
    >
      {/* Dedicated isolated WebGL canvas mount */}
      <div
        ref={mountRef}
        className="fixed inset-0 h-full w-full cursor-grab active:cursor-grabbing"
      />

      {/* Exact centered typography matching the reference artwork */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: isReady && showCaption ? 1 : 0, y: 0 }}
        transition={{ duration: 0.9, delay: 0.65, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center px-6 pt-16 text-center"
      >
        <h2
          className="font-sans text-[clamp(1.65rem,4.4vw,2.65rem)] font-medium leading-[1.24] tracking-[-0.015em] text-white"
          style={{
            textShadow: '0 2px 18px rgba(0, 0, 0, 0.9), 0 0 8px rgba(0, 0, 0, 0.75)',
          }}
        >
          Who needs flowers ?
          <br />
          If u can code them!
        </h2>
      </motion.div>

      {/* Subtle top-right caption hide/show toggle (solid rgba, zero backdrop-filter over WebGL) */}
      <button
        type="button"
        onClick={() => setShowCaption((prev) => !prev)}
        aria-label={showCaption ? 'Hide text overlay' : 'Show text overlay'}
        title={showCaption ? 'Hide text' : 'Show text'}
        className="fixed top-4 right-4 z-20 flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-black/75 text-white/75 transition-colors hover:border-white/35 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f472b6]"
      >
        {showCaption ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>

      {/* Clean continue CTA positioned neatly above the bottom music dock */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: isReady ? 1 : 0, y: 0 }}
        transition={{ duration: 0.7, delay: 1.25, ease: [0.22, 1, 0.36, 1] }}
        className="fixed bottom-24 left-1/2 z-20 -translate-x-1/2"
      >
        <button
          type="button"
          onClick={onComplete}
          className="group flex items-center gap-2 rounded-full border border-[#ff8ec7]/35 bg-[#1b0611]/90 px-5 py-2.5 text-xs font-medium tracking-[0.08em] text-[#ffe6f3] shadow-lg shadow-black/60 transition-all hover:border-[#ff8ec7]/70 hover:bg-[#2c0a1b] hover:text-white active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f472b6]"
        >
          <span>Continue to Memories</span>
          <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
        </button>
      </motion.div>
    </section>
  );
};
