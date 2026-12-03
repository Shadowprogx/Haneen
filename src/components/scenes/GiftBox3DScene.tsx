import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { motion } from 'motion/react';
import { ArrowRight, X } from 'lucide-react';
import { GIFT_BOX_STICKERS, GIFT_LETTER_PHOTOS, GIFT_MESSAGE } from '../../config/assets';
import { usePersistentAudio } from '../../context/AudioContext';
import {
  createMiniHeartGeometry,
  createRadialGlowTexture,
  detectSoftwareWebGL,
  scheduleAfterDraw,
} from '../../three/webglUtils';

interface GiftBox3DSceneProps {
  onContinueToNext: () => void;
}

/**
 * Procedurally paints the pastel pink & white gift wrap texture onto a 1024x1024
 * CanvasTexture and applies the user's two uploaded images as glossy die-cut stickers
 * flanking the vertical satin pink ribbon (replacing Hello Kitty).
 */
function createCustomStickerBoxTexture(
  anisotropy: number,
  stickerUrls: string[]
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  const drawStickerHeart = (cx: number, cy: number, s: number, fill: string, rot = 0) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(0, s * 0.35);
    ctx.bezierCurveTo(s * 0.65, -s * 0.45, s * 1.4, s * 0.35, 0, s * 1.35);
    ctx.bezierCurveTo(-s * 1.4, s * 0.35, -s * 0.65, -s * 0.45, 0, s * 0.35);
    ctx.fill();
    ctx.restore();
  };

  const drawStar = (cx: number, cy: number, r: number, fill: string) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.quadraticCurveTo(r * 0.22, -r * 0.22, r, 0);
    ctx.quadraticCurveTo(r * 0.22, r * 0.22, 0, r);
    ctx.quadraticCurveTo(-r * 0.22, r * 0.22, -r, 0);
    ctx.quadraticCurveTo(-r * 0.22, -r * 0.22, 0, -r);
    ctx.fill();
    ctx.restore();
  };

  const roundedRectPath = (x: number, y: number, w: number, h: number, r: number) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  };

  const drawDieCutSticker = (
    img: HTMLImageElement,
    cx: number,
    cy: number,
    boxSize: number,
    tiltRad: number
  ) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tiltRad);

    const pad = 18;
    const outer = boxSize + pad * 2;
    const halfOut = outer / 2;
    const halfIn = boxSize / 2;

    // Soft realistic sticker shadow on the gift box paper
    ctx.shadowColor = 'rgba(130, 32, 78, 0.28)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetX = 4;
    ctx.shadowOffsetY = 10;

    // Crisp white vinyl die-cut sticker border
    ctx.fillStyle = '#ffffff';
    roundedRectPath(-halfOut, -halfOut, outer, outer, 34);
    ctx.fill();

    // Reset shadow for sharp artwork & border
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;

    ctx.strokeStyle = '#f5b8d4';
    ctx.lineWidth = 4;
    roundedRectPath(-halfOut, -halfOut, outer, outer, 34);
    ctx.stroke();

    // Clip to inner rounded square and cover-fit the uploaded sticker image cleanly
    ctx.save();
    roundedRectPath(-halfIn, -halfIn, boxSize, boxSize, 22);
    ctx.clip();

    const iw = Math.max(1, img.naturalWidth);
    const ih = Math.max(1, img.naturalHeight);
    const scale = Math.max(boxSize / iw, boxSize / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);

    // Subtle diagonal glossy vinyl sticker reflection highlight
    const sheen = ctx.createLinearGradient(-halfIn, -halfIn, halfIn, halfIn);
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0.24)');
    sheen.addColorStop(0.35, 'rgba(255, 255, 255, 0.04)');
    sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
    sheen.addColorStop(1, 'rgba(255, 255, 255, 0.12)');
    ctx.fillStyle = sheen;
    ctx.fillRect(-halfIn, -halfIn, boxSize, boxSize);

    ctx.restore();
    ctx.restore();
  };

  const paintBasePaper = () => {
    // Base cream-white gift box paper with delicate pastel pink stripes
    ctx.fillStyle = '#fff9fc';
    ctx.fillRect(0, 0, 1024, 1024);

    ctx.fillStyle = '#fde6f1';
    for (let x = 0; x < 1024; x += 64) {
      ctx.fillRect(x, 0, 26, 1024);
    }

    // Soft scalloped blush trim along top and bottom borders
    ctx.fillStyle = '#f9b9d6';
    ctx.fillRect(0, 0, 1024, 54);
    ctx.fillRect(0, 970, 1024, 54);
    for (let x = 28; x < 1024; x += 56) {
      ctx.beginPath();
      ctx.arc(x, 54, 24, 0, Math.PI);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x, 970, 24, Math.PI, Math.PI * 2);
      ctx.fill();
    }

    // Romantic hearts & sparkle stars framing the two custom stickers
    drawStickerHeart(235, 195, 26, '#f472b6', -0.2);
    drawStickerHeart(785, 195, 26, '#ec4899', 0.2);
    drawStickerHeart(155, 790, 24, '#f9a8d4', 0.18);
    drawStickerHeart(868, 790, 24, '#f472b6', -0.18);
    drawStickerHeart(330, 825, 18, '#ec4899', -0.12);
    drawStickerHeart(695, 825, 18, '#f9a8d4', 0.14);

    drawStar(125, 275, 20, '#fbbf24');
    drawStar(898, 275, 20, '#fbbf24');
    drawStar(360, 235, 15, '#f472b6');
    drawStar(665, 235, 15, '#f472b6');
    drawStar(250, 835, 18, '#fbbf24');
    drawStar(775, 835, 18, '#fbbf24');
  };

  paintBasePaper();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;

  // Load both uploaded sticker images asynchronously and repaint cleanly onto the texture
  const loadedImages: (HTMLImageElement | null)[] = [null, null];
  const repaintWithStickers = () => {
    paintBasePaper();
    // Left panel sticker (left of vertical center ribbon)
    if (loadedImages[0]) {
      drawDieCutSticker(loadedImages[0], 235, 520, 290, -0.09);
    }
    // Right panel sticker (right of vertical center ribbon)
    if (loadedImages[1]) {
      drawDieCutSticker(loadedImages[1], 789, 520, 290, 0.09);
    }
    tex.needsUpdate = true;
  };

  stickerUrls.slice(0, 2).forEach((url, idx) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => {
      loadedImages[idx] = img;
      repaintWithStickers();
    };
    img.src = url;
  });

  return tex;
}

/**
 * Procedural pastel polka-dot pink & white lid top texture.
 */
function createLidTopTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ffeaf4';
  ctx.fillRect(0, 0, 512, 512);

  // Soft white polka dots
  ctx.fillStyle = '#ffffff';
  for (let y = 28; y < 512; y += 56) {
    for (let x = 28; x < 512; x += 56) {
      const offsetX = (Math.floor(y / 56) % 2) * 28;
      ctx.beginPath();
      ctx.arc((x + offsetX) % 512, y, 10, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Delicate pink inner frame border
  ctx.strokeStyle = '#f48bb8';
  ctx.lineWidth = 10;
  ctx.strokeRect(20, 20, 472, 472);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Procedurally builds a 3D curled/spiral birthday party streamer ribbon
 * ("خراطيش عيد الميلاد") that shoots out of the gift box alongside the hearts.
 */
function createCurledStreamerGeometry(): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  const turns = 2.6;
  const steps = 28;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const angle = t * Math.PI * 2 * turns;
    const radius = 0.065 + t * 0.055;
    pts.push(
      new THREE.Vector3(
        Math.cos(angle) * radius,
        (t - 0.5) * 0.95,
        Math.sin(angle) * radius
      )
    );
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const geo = new THREE.TubeGeometry(curve, 28, 0.028, 6, false);
  // Slightly flatten into a curling foil party ribbon
  geo.scale(1.15, 1, 0.45);
  return geo;
}

export const GiftBox3DScene: React.FC<GiftBox3DSceneProps> = ({ onContinueToNext }) => {
  const { playLetterSound, switchToFairySound } = usePersistentAudio();
  const mountRef = useRef<HTMLDivElement | null>(null);
  const openRequestedRef = useRef(false);

  const [isOpened, setIsOpened] = useState(false);
  const [showLetter, setShowLetter] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);
  const [zoomedPhoto, setZoomedPhoto] = useState<{ src: string; alt: string } | null>(null);

  const triggerOpenGift = () => {
    if (openRequestedRef.current) return;
    openRequestedRef.current = true;
    // Start the extracted video soundtrack IMMEDIATELY when she clicks on the Gift Box!
    playLetterSound(true);
    setIsOpened(true);
    // Start raising the readable letter sheet directly out of the box mouth right as the lid swings open
    window.setTimeout(() => {
      setShowLetter(true);
    }, 520);
  };

  // Close zoomed photo cleanly with Escape key
  useEffect(() => {
    if (!zoomedPhoto) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZoomedPhoto(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [zoomedPhoto]);

  const triggerOpenGiftRef = useRef(triggerOpenGift);
  triggerOpenGiftRef.current = triggerOpenGift;

  const handleLeaveMessageScene = () => {
    // Stop the Gift Box video sound and start John Michael Howell — "Fairy" (0:48) immediately
    switchToFairySound();
    onContinueToNext();
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xfce7f2);
    scene.fog = new THREE.FogExp2(0xfce7f2, 0.022);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      50,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      100
    );
    camera.position.set(0, 2.7, 9.2);
    camera.lookAt(0, 0.85, 0);

    // Warm pastel pink studio lighting rig (<= 3 shadow casters)
    const hemi = new THREE.HemisphereLight(0xffffff, 0xf7b8d5, 1.05);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff7fa, 1.85);
    keyLight.position.set(5.5, 9, 6.5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 26;
    keyLight.shadow.camera.left = -5;
    keyLight.shadow.camera.right = 5;
    keyLight.shadow.camera.top = 5;
    keyLight.shadow.camera.bottom = -5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xff85c0, 1.15);
    rimLight.position.set(-6, 4.5, -5);
    scene.add(rimLight);

    // Grounded soft studio floor + radial contact shadow directly beneath the gift box
    const floorGeo = new THREE.CircleGeometry(36, 48);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0xfbe2ee,
      roughness: 0.88,
      metalness: 0.02,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = -0.02;
    floorMesh.receiveShadow = !isSoftwareGl;
    scene.add(floorMesh);

    const contactTex = createRadialGlowTexture(
      'rgba(150, 45, 95, 0.32)',
      'rgba(190, 75, 130, 0.14)',
      'rgba(252, 231, 242, 0)'
    );
    const contactGeo = new THREE.PlaneGeometry(4.8, 4.8);
    const contactMat = new THREE.MeshBasicMaterial({
      map: contactTex,
      transparent: true,
      depthWrite: false,
    });
    const contactShadow = new THREE.Mesh(contactGeo, contactMat);
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.005;
    scene.add(contactShadow);

    // =========================================================================
    // COMPOSITE 3D HELLO KITTY GIFT BOX (Bottom-centered at y = 0)
    // =========================================================================
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const kittySideTex = createCustomStickerBoxTexture(maxAniso, GIFT_BOX_STICKERS);
    const lidTopTex = createLidTopTexture(maxAniso);

    const giftRoot = new THREE.Group();
    giftRoot.position.set(0, 0, 0);
    scene.add(giftRoot);

    const BOX_W = 2.4;
    const BOX_H = 1.95;
    const BOX_D = 2.4;
    const WALL_T = 0.1;

    // Materials with deliberate roughness delta (>= 0.25) between matte paper & glossy satin ribbon
    const paperSideMat = new THREE.MeshStandardMaterial({
      map: kittySideTex,
      roughness: 0.72,
      metalness: 0.02,
    });
    const paperPlainMat = new THREE.MeshStandardMaterial({
      color: 0xfff7fb,
      roughness: 0.74,
      metalness: 0.02,
    });
    const velvetInteriorMat = new THREE.MeshStandardMaterial({
      color: 0xffb3d6,
      emissive: 0xff5fa2,
      emissiveIntensity: 0.25,
      roughness: 0.85,
      metalness: 0.0,
    });
    const satinRibbonMat = new THREE.MeshPhysicalMaterial({
      color: 0xec4899,
      roughness: 0.24,
      metalness: 0.14,
      clearcoat: 0.65,
      clearcoatRoughness: 0.2,
      sheen: 0.85,
      sheenColor: new THREE.Color(0xffc2df),
    });
    const lidTopMat = new THREE.MeshStandardMaterial({
      map: lidTopTex,
      roughness: 0.68,
      metalness: 0.02,
    });
    const lidRimMat = new THREE.MeshStandardMaterial({
      color: 0xffb5d8,
      roughness: 0.65,
      metalness: 0.04,
    });
    const charmMat = new THREE.MeshPhysicalMaterial({
      color: 0xff5fa2,
      roughness: 0.18,
      metalness: 0.2,
      clearcoat: 1.0,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    // 1. Hollow 5-wall box base so opening reveals a real glowing interior
    const baseGroup = new THREE.Group();
    giftRoot.add(baseGroup);

    const bottomFloor = new THREE.Mesh(
      new THREE.BoxGeometry(BOX_W, WALL_T, BOX_D),
      velvetInteriorMat
    );
    bottomFloor.position.y = WALL_T / 2;
    bottomFloor.castShadow = true;
    bottomFloor.receiveShadow = true;
    baseGroup.add(bottomFloor);

    const frontWallGeo = new THREE.BoxGeometry(BOX_W, BOX_H, WALL_T);
    const sideWallGeo = new THREE.BoxGeometry(WALL_T, BOX_H, BOX_D - WALL_T * 2);

    const frontWall = new THREE.Mesh(frontWallGeo, [
      paperPlainMat,
      paperPlainMat,
      paperPlainMat,
      paperPlainMat,
      paperSideMat,
      velvetInteriorMat,
    ]);
    frontWall.position.set(0, BOX_H / 2, BOX_D / 2 - WALL_T / 2);
    frontWall.castShadow = true;

    const backWall = new THREE.Mesh(frontWallGeo, [
      paperPlainMat,
      paperPlainMat,
      paperPlainMat,
      paperPlainMat,
      velvetInteriorMat,
      paperSideMat,
    ]);
    backWall.position.set(0, BOX_H / 2, -BOX_D / 2 + WALL_T / 2);
    backWall.castShadow = true;

    const rightWall = new THREE.Mesh(sideWallGeo, [
      paperSideMat,
      velvetInteriorMat,
      paperPlainMat,
      paperPlainMat,
      paperPlainMat,
      paperPlainMat,
    ]);
    rightWall.position.set(BOX_W / 2 - WALL_T / 2, BOX_H / 2, 0);
    rightWall.castShadow = true;

    const leftWall = new THREE.Mesh(sideWallGeo, [
      velvetInteriorMat,
      paperSideMat,
      paperPlainMat,
      paperPlainMat,
      paperPlainMat,
      paperPlainMat,
    ]);
    leftWall.position.set(-BOX_W / 2 + WALL_T / 2, BOX_H / 2, 0);
    leftWall.castShadow = true;

    baseGroup.add(frontWall, backWall, rightWall, leftWall);

    // 2. Satin pink vertical ribbon bands wrapping all 4 sides of the base
    const ribBandFB = new THREE.BoxGeometry(0.36, BOX_H + 0.02, BOX_D + 0.05);
    const ribBandLR = new THREE.BoxGeometry(BOX_W + 0.05, BOX_H + 0.02, 0.36);
    const baseRib1 = new THREE.Mesh(ribBandFB, satinRibbonMat);
    baseRib1.position.y = BOX_H / 2;
    const baseRib2 = new THREE.Mesh(ribBandLR, satinRibbonMat);
    baseRib2.position.y = BOX_H / 2;
    baseGroup.add(baseRib1, baseRib2);

    // 3. Glossy 3D heart charm embossed on the front satin ribbon
    const frontCharmGeo = createMiniHeartGeometry(0.24);
    const frontCharm = new THREE.Mesh(frontCharmGeo, charmMat);
    frontCharm.position.set(0, BOX_H * 0.56, BOX_D / 2 + 0.06);
    baseGroup.add(frontCharm);

    // 4. Warm glowing interior light, blush glow & 3D letter paper tucked INSIDE the box
    const innerGlowLight = new THREE.PointLight(0xff7ec0, 0.2, 9, 1.5);
    innerGlowLight.position.set(0, BOX_H * 0.65, 0);
    giftRoot.add(innerGlowLight);

    const innerGlowTex = createRadialGlowTexture(
      'rgba(255, 245, 250, 0.95)',
      'rgba(255, 130, 195, 0.65)',
      'rgba(255, 130, 195, 0)'
    );
    const innerGlowMat = new THREE.SpriteMaterial({
      map: innerGlowTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0,
    });
    const innerGlowSprite = new THREE.Sprite(innerGlowMat);
    innerGlowSprite.position.set(0, BOX_H + 0.1, 0);
    innerGlowSprite.scale.set(2.8, 2.8, 1);
    giftRoot.add(innerGlowSprite);

    // 3D physical cream-blush letter sheet nestled inside the box that rises up when the lid opens!
    const paperSheetGroup = new THREE.Group();
    paperSheetGroup.position.set(0, BOX_H * 0.45, 0);
    giftRoot.add(paperSheetGroup);

    const paperSheetGeo = new THREE.BoxGeometry(1.55, 1.12, 0.035);
    const paperSheetMat = new THREE.MeshStandardMaterial({
      color: 0xfff8fb,
      emissive: 0xffcce4,
      emissiveIntensity: 0.28,
      roughness: 0.55,
      metalness: 0.02,
      transparent: true,
      opacity: 1,
    });
    const paperSheetMesh = new THREE.Mesh(paperSheetGeo, paperSheetMat);
    paperSheetGroup.add(paperSheetMesh);

    const waxSealMesh = new THREE.Mesh(
      createMiniHeartGeometry(0.18),
      new THREE.MeshPhysicalMaterial({
        color: 0xe11d6b,
        roughness: 0.22,
        metalness: 0.18,
        clearcoat: 0.9,
      })
    );
    waxSealMesh.position.set(0, 0.26, 0.03);
    paperSheetGroup.add(waxSealMesh);

    // 5. Overhanging Hinged Lid Group (pivoted at back-top rim for realistic opening!)
    const LID_W = BOX_W + 0.2;
    const LID_H = 0.44;
    const LID_D = BOX_D + 0.2;

    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, BOX_H, -LID_D / 2);
    giftRoot.add(lidPivot);

    const lidLocal = new THREE.Group();
    lidLocal.position.set(0, 0, LID_D / 2);
    lidPivot.add(lidLocal);

    const lidMesh = new THREE.Mesh(new THREE.BoxGeometry(LID_W, LID_H, LID_D), [
      lidRimMat,
      lidRimMat,
      lidTopMat,
      velvetInteriorMat,
      lidRimMat,
      lidRimMat,
    ]);
    lidMesh.position.y = LID_H / 2 - 0.12;
    lidMesh.castShadow = true;
    lidLocal.add(lidMesh);

    // Satin ribbon bands crossing over the lid
    const lidRib1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, LID_H + 0.04, LID_D + 0.05),
      satinRibbonMat
    );
    lidRib1.position.y = LID_H / 2 - 0.12;
    const lidRib2 = new THREE.Mesh(
      new THREE.BoxGeometry(LID_W + 0.05, LID_H + 0.04, 0.38),
      satinRibbonMat
    );
    lidRib2.position.y = LID_H / 2 - 0.12;
    lidLocal.add(lidRib1, lidRib2);

    // 6. Sculpted 3D Satin Bow on top of the lid (separate group so ribbon unties first!)
    const bowGroup = new THREE.Group();
    bowGroup.position.set(0, LID_H - 0.06, 0);
    lidLocal.add(bowGroup);

    const bowKnot = new THREE.Mesh(new THREE.SphereGeometry(0.24, 24, 18), satinRibbonMat);
    bowKnot.scale.set(1.1, 0.78, 1.1);
    bowKnot.position.y = 0.14;
    bowGroup.add(bowKnot);

    // Four plump satin ribbon bow loops arranged symmetrically
    const loopGeo = new THREE.TorusGeometry(0.42, 0.135, 16, 36);
    const loopAngles = [0.38, Math.PI - 0.38, Math.PI + 0.38, -0.38];
    const bowLoops: THREE.Mesh[] = [];
    loopAngles.forEach((ang) => {
      const loop = new THREE.Mesh(loopGeo, satinRibbonMat);
      loop.scale.set(1.18, 0.86, 0.52);
      loop.position.set(Math.cos(ang) * 0.42, 0.25, Math.sin(ang) * 0.42);
      loop.rotation.set(0.32, -ang, 0.22);
      loop.castShadow = true;
      bowGroup.add(loop);
      bowLoops.push(loop);
    });

    // Two fluttering ribbon tails curved gracefully over the front-side of the lid
    const makeTail = (sideSign: number) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.12, 0.08),
        new THREE.Vector3(sideSign * 0.48, 0.08, 0.48),
        new THREE.Vector3(sideSign * 0.82, -0.02, 0.92),
        new THREE.Vector3(sideSign * 1.02, -0.18, 1.18),
      ]);
      const geo = new THREE.TubeGeometry(curve, 24, 0.075, 10, false);
      geo.scale(1, 0.38, 1);
      return new THREE.Mesh(geo, satinRibbonMat);
    };
    bowGroup.add(makeTail(-1), makeTail(1));

    // 7. Instanced 3D Hearts emerging upward when the gift opens!
    const HEART_COUNT = 64;
    const emergingGeo = createMiniHeartGeometry(0.16);
    const emergingMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.2,
      metalness: 0.12,
      clearcoat: 0.9,
      emissive: 0x8f194d,
      emissiveIntensity: 0.35,
    });
    const emergingHearts = new THREE.InstancedMesh(emergingGeo, emergingMat, HEART_COUNT);
    emergingHearts.frustumCulled = false;

    const heartPalette = [0xff4d9a, 0xff85c0, 0xf43f8e, 0xffc2df, 0xfbbf24];
    const heartParticles = Array.from({ length: HEART_COUNT }, (_, i) => {
      emergingHearts.setColorAt(i, new THREE.Color(heartPalette[i % heartPalette.length]));
      return {
        angle: Math.random() * Math.PI * 2,
        spreadRadius: 0.45 + Math.random() * 3.1,
        speedY: 0.65 + Math.random() * 1.15,
        phase: Math.random() * 3.5,
        rotSpeed: (Math.random() - 0.5) * 2.2,
        baseScale: 0.52 + Math.random() * 0.95,
      };
    });
    if (emergingHearts.instanceColor) emergingHearts.instanceColor.needsUpdate = true;
    scene.add(emergingHearts);

    // 8. Birthday Party Poppers ("خراطيش عيد الميلاد"):
    //    8a. 190 shiny foil confetti pieces exploding out of the gift box in festive fountain bursts!
    const CONFETTI_COUNT = 190;
    const confettiGeo = new THREE.PlaneGeometry(0.16, 0.085);
    const confettiMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.24,
      metalness: 0.45,
      side: THREE.DoubleSide,
      emissive: 0x331022,
      emissiveIntensity: 0.18,
    });
    const confettiMesh = new THREE.InstancedMesh(confettiGeo, confettiMat, CONFETTI_COUNT);
    confettiMesh.frustumCulled = false;

    const partyPalette = [
      0xfbbf24, // birthday gold
      0xec4899, // hot rose pink
      0x38bdf8, // party sky blue
      0xc084fc, // festive lilac
      0xf43f5e, // ruby coral
      0x34d399, // mint pop
      0xfef08a, // champagne sparkle
      0xffffff, // pearl white
    ];
    const confettiParticles = Array.from({ length: CONFETTI_COUNT }, (_, i) => {
      confettiMesh.setColorAt(i, new THREE.Color(partyPalette[i % partyPalette.length]));
      const theta = Math.random() * Math.PI * 2;
      const radialSpeed = 0.75 + Math.random() * 2.85;
      return {
        vx: Math.cos(theta) * radialSpeed,
        vz: Math.sin(theta) * radialSpeed,
        vy: 5.0 + Math.random() * 4.4,
        // First 110 burst immediately as the popper fires; the rest stagger in joyful follow-up pops
        delay: i < 110 ? Math.random() * 0.18 : 0.4 + Math.random() * 3.2,
        cycleDur: 3.6 + Math.random() * 1.9,
        swayFreq: 2.2 + Math.random() * 3.0,
        swayAmp: 0.18 + Math.random() * 0.35,
        spinX: (Math.random() - 0.5) * 10,
        spinY: (Math.random() - 0.5) * 10,
        spinZ: (Math.random() - 0.5) * 8,
        scaleX: 0.7 + Math.random() * 0.9,
        scaleY: 0.7 + Math.random() * 0.8,
        phase: Math.random() * Math.PI * 2,
      };
    });
    if (confettiMesh.instanceColor) confettiMesh.instanceColor.needsUpdate = true;
    scene.add(confettiMesh);

    //    8b. 30 3D curled spiral birthday party streamers shooting out from inside the box!
    const STREAMER_COUNT = 30;
    const streamerGeo = createCurledStreamerGeometry();
    const streamerMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.22,
      metalness: 0.35,
      clearcoat: 0.85,
      emissive: 0x3b1228,
      emissiveIntensity: 0.2,
    });
    const streamerMesh = new THREE.InstancedMesh(streamerGeo, streamerMat, STREAMER_COUNT);
    streamerMesh.frustumCulled = false;

    const streamerParticles = Array.from({ length: STREAMER_COUNT }, (_, i) => {
      streamerMesh.setColorAt(i, new THREE.Color(partyPalette[i % partyPalette.length]));
      const theta = (i / STREAMER_COUNT) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      const radialSpeed = 1.05 + Math.random() * 2.2;
      return {
        vx: Math.cos(theta) * radialSpeed,
        vz: Math.sin(theta) * radialSpeed,
        vy: 5.2 + Math.random() * 3.4,
        delay: i < 18 ? Math.random() * 0.16 : 0.6 + Math.random() * 2.8,
        cycleDur: 4.0 + Math.random() * 1.6,
        spinY: (Math.random() - 0.5) * 5.2,
        tiltZ: (Math.random() - 0.5) * 1.1,
        baseScale: 0.78 + Math.random() * 0.55,
      };
    });
    if (streamerMesh.instanceColor) streamerMesh.instanceColor.needsUpdate = true;
    scene.add(streamerMesh);

    // Pre-allocated math helpers
    const dummy = new THREE.Object3D();
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const pointerParallax = { x: 0, y: 0 };
    const camTargetLook = new THREE.Vector3(0, 0.95, 0);

    const onPointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerParallax.x = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      pointerParallax.y = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (openRequestedRef.current) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObject(giftRoot, true);
      if (hits.length > 0) {
        triggerOpenGiftRef.current();
      }
    };

    const onContextLost = (ev: Event) => ev.preventDefault();

    renderer.domElement.addEventListener('pointermove', onPointerMove, { passive: true });
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);

    const onResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let elapsed = 0;
    let openTime = 0;

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      elapsed += dt;

      if (openRequestedRef.current) {
        openTime += dt;
      }

      // 1. Subtle inviting rotation; centers cleanly facing forward below the floating letter when opened
      const idleRotY = openRequestedRef.current
        ? Math.sin(elapsed * 0.5) * 0.12
        : Math.sin(elapsed * 0.6) * 0.24 + pointerParallax.x * 0.35;
      giftRoot.rotation.y = THREE.MathUtils.damp(giftRoot.rotation.y, idleRotY, 3.2, dt);

      // Gentle hover breath while closed; lowers smoothly into the lower frame so the letter & 4 photos float cleanly ABOVE it!
      const targetY = openRequestedRef.current ? -1.95 : Math.sin(elapsed * 1.8) * 0.04;
      giftRoot.position.y = THREE.MathUtils.damp(giftRoot.position.y, targetY, 2.8, dt);

      // 2. Bow unties & lifts smoothly first (0s -> 0.55s)
      const bowLift = Math.min(1, openTime / 0.58);
      const easedBow = 1 - Math.pow(1 - bowLift, 3);
      bowGroup.position.y = LID_H - 0.06 + easedBow * 0.55;
      bowGroup.scale.setScalar(1 + easedBow * 0.14);
      bowLoops.forEach((loop, idx) => {
        loop.rotation.z = 0.22 + easedBow * (idx % 2 === 0 ? 0.45 : -0.45);
      });

      // 3. Lid hinges gracefully backward (0.22s -> 1.25s)
      const lidT = Math.max(0, Math.min(1, (openTime - 0.22) / 1.05));
      const easedLid = 1 - Math.pow(1 - lidT, 3);
      lidPivot.rotation.x = -easedLid * 1.98;
      lidPivot.position.y = BOX_H + easedLid * 0.12;

      // 3b. 3D Letter paper physically rises straight up out of the box interior (0.32s -> 1.15s)
      // then hands off seamlessly to the crisp floating readable letter sheet right above the box!
      const paperRiseT = Math.max(0, Math.min(1, (openTime - 0.32) / 0.95));
      const easedPaper = 1 - Math.pow(1 - paperRiseT, 3);
      paperSheetGroup.position.y = BOX_H * 0.48 + easedPaper * 2.25;
      paperSheetGroup.rotation.x = (1 - easedPaper) * 0.42;
      paperSheetGroup.scale.setScalar(0.65 + easedPaper * 0.48);
      // Softly fade 3D proxy once the full readable paper sheet blooms seamlessly in its place
      const proxyFadeOut = Math.max(0, Math.min(1, (openTime - 0.85) / 0.45));
      paperSheetMat.opacity = 1 - proxyFadeOut;
      paperSheetGroup.visible = proxyFadeOut < 0.98;

      // 4. Widened camera framing so the open box, hearts, party poppers, letter & 4 photos all breathe comfortably
      const isMobile = container.clientWidth < 768;
      const targetCamX = openRequestedRef.current ? 0 : pointerParallax.x * 0.5;
      const targetCamY = openRequestedRef.current
        ? isMobile
          ? 3.2
          : 2.95
        : 2.7 + pointerParallax.y * 0.22;
      const targetCamZ = openRequestedRef.current ? (isMobile ? 11.2 : 10.2) : 9.2;

      camera.position.x = THREE.MathUtils.damp(camera.position.x, targetCamX, 2.5, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, targetCamY, 2.5, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, targetCamZ, 2.5, dt);

      camTargetLook.x = THREE.MathUtils.damp(camTargetLook.x, 0, 2.6, dt);
      camTargetLook.y = THREE.MathUtils.damp(
        camTargetLook.y,
        openRequestedRef.current ? 1.35 : 0.92,
        2.5,
        dt
      );
      camera.lookAt(camTargetLook);

      // 5. Warm pink interior glow swells from inside the box
      innerGlowLight.intensity = THREE.MathUtils.damp(
        innerGlowLight.intensity,
        openRequestedRef.current ? 6.8 : 0.2,
        2.5,
        dt
      );
      innerGlowMat.opacity = THREE.MathUtils.damp(
        innerGlowMat.opacity,
        openRequestedRef.current ? 0.92 : 0,
        2.6,
        dt
      );
      const glowPulse = 3.2 + Math.sin(elapsed * 2.4) * 0.32;
      innerGlowSprite.scale.set(glowPulse, glowPulse, 1);

      // 6. Floating 3D hearts emerge continuously from inside the opened box
      const heartsActive = Math.max(0, openTime - 0.38);
      for (let i = 0; i < HEART_COUNT; i++) {
        const p = heartParticles[i];
        if (heartsActive <= 0) {
          dummy.position.set(0, -10, 0);
          dummy.scale.setScalar(0.001);
        } else {
          const cycle = ((heartsActive * p.speedY + p.phase) % 4.4) / 4.4; // 0..1 rise cycle
          const riseY = BOX_H * 0.65 + cycle * 6.0 + giftRoot.position.y;
          const radial = p.spreadRadius * Math.pow(cycle, 0.72);
          const swirlAngle = p.angle + cycle * 2.1;
          dummy.position.set(
            Math.cos(swirlAngle) * radial,
            riseY,
            Math.sin(swirlAngle) * radial
          );
          dummy.rotation.set(0, swirlAngle + elapsed * p.rotSpeed, Math.sin(elapsed + p.phase) * 0.25);
          const envScale = Math.sin(cycle * Math.PI);
          dummy.scale.setScalar(p.baseScale * envScale * Math.min(1, heartsActive * 1.4));
        }
        dummy.updateMatrix();
        emergingHearts.setMatrixAt(i, dummy.matrix);
      }
      emergingHearts.instanceMatrix.needsUpdate = true;

      // 7. Birthday Party Poppers ("خراطيش عيد الميلاد") — Confetti Cannon Fountain!
      const popperActive = Math.max(0, openTime - 0.28);
      const originY = BOX_H * 0.78 + giftRoot.position.y;
      for (let i = 0; i < CONFETTI_COUNT; i++) {
        const c = confettiParticles[i];
        const localT = popperActive - c.delay;
        if (localT <= 0) {
          dummy.position.set(0, -12, 0);
          dummy.scale.setScalar(0.0001);
        } else {
          const t = localT % c.cycleDur;
          const normT = t / c.cycleDur;
          // Ballistic pop with soft air drag so pieces burst fast then flutter lazily down
          const drag = 1 - Math.exp(-t * 1.35);
          const x = c.vx * drag * 1.9 + Math.sin(t * c.swayFreq + c.phase) * c.swayAmp;
          const z = c.vz * drag * 1.9 + Math.cos(t * c.swayFreq * 0.85 + c.phase) * c.swayAmp;
          const y = originY + c.vy * drag * 1.25 - 0.72 * t * t;

          const fadeIn = Math.min(1, t * 7.5);
          const fadeOut = normT > 0.78 ? Math.max(0, 1 - (normT - 0.78) / 0.22) : 1;
          const s = fadeIn * fadeOut;

          dummy.position.set(x, y, z);
          dummy.rotation.set(t * c.spinX + c.phase, t * c.spinY, t * c.spinZ);
          dummy.scale.set(c.scaleX * s, c.scaleY * s, 1);
        }
        dummy.updateMatrix();
        confettiMesh.setMatrixAt(i, dummy.matrix);
      }
      confettiMesh.instanceMatrix.needsUpdate = true;

      // 8. Curled 3D Party Streamers shooting skyward out of the box!
      for (let i = 0; i < STREAMER_COUNT; i++) {
        const st = streamerParticles[i];
        const localT = popperActive - st.delay;
        if (localT <= 0) {
          dummy.position.set(0, -12, 0);
          dummy.scale.setScalar(0.0001);
        } else {
          const t = localT % st.cycleDur;
          const normT = t / st.cycleDur;
          const drag = 1 - Math.exp(-t * 1.25);
          const x = st.vx * drag * 2.05;
          const z = st.vz * drag * 2.05;
          const y = originY + st.vy * drag * 1.28 - 0.68 * t * t;

          const fadeIn = Math.min(1, t * 6.0);
          const fadeOut = normT > 0.75 ? Math.max(0, 1 - (normT - 0.75) / 0.25) : 1;
          const s = st.baseScale * fadeIn * fadeOut;

          dummy.position.set(x, y, z);
          dummy.rotation.set(
            st.tiltZ * Math.min(1, t * 1.4),
            t * st.spinY,
            Math.sin(t * 2.4 + i) * 0.45
          );
          dummy.scale.set(s, s * (0.65 + Math.min(0.65, t * 1.1)), s);
        }
        dummy.updateMatrix();
        streamerMesh.setMatrixAt(i, dummy.matrix);
      }
      streamerMesh.instanceMatrix.needsUpdate = true;

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        scheduleAfterDraw(renderer, tick, (id) => {
          frameId = id;
        });
      } else {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);

      // Full recursive GPU geometry & material disposal so replaying never leaks WebGL buffers
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else {
            mesh.material?.dispose();
          }
        }
      });
      innerGlowMat.dispose();
      kittySideTex.dispose();
      lidTopTex.dispose();
      contactTex.dispose();
      innerGlowTex.dispose();
      envRT.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <section className="relative min-h-screen w-full overflow-x-hidden bg-[#fce7f2] text-[#43152a]">
      {/* Isolated full-bleed 3D WebGL viewport pinned cleanly behind scrolling mobile content */}
      <div
        ref={mountRef}
        className={`fixed inset-0 h-screen w-full ${isOpened ? 'cursor-default' : 'cursor-pointer'}`}
      />

      {webglFailed && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#fce7f2]">
          <p className="font-editorial text-3xl text-[#9d2459]">Your Birthday Gift Awaits</p>
        </div>
      )}

      {/* Closed state header & invitation — completely unobstructed central 3D box */}
      {!isOpened && (
        <>
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="pointer-events-none absolute inset-x-0 top-9 z-20 px-6 text-center"
          >
            <p className="text-xs font-semibold tracking-[0.2em] text-[#b8326d]">
              {GIFT_MESSAGE.closedKicker}
            </p>
            <h2 className="font-editorial mt-2 text-3xl font-semibold text-[#47142b] sm:text-4xl">
              {GIFT_MESSAGE.closedPrompt}
            </h2>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.75, delay: 0.25 }}
            className="absolute inset-x-0 bottom-24 z-20 flex justify-center px-6"
          >
            <button
              type="button"
              onClick={triggerOpenGift}
              className="inline-flex min-h-[48px] items-center justify-center rounded-full border border-[#f472b6]/40 bg-gradient-to-r from-[#d9387a] to-[#ec4899] px-8 py-3 text-sm font-semibold text-white shadow-[0_14px_34px_rgba(217,56,122,0.36)] transition-transform duration-200 hover:scale-[1.03] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#c2316b]"
            >
              <span className="whitespace-nowrap">{GIFT_MESSAGE.buttonClosed}</span>
            </button>
          </motion.div>
        </>
      )}

      {/* Opened state: Romantic Letter Paper + 4 Personal Photos (2 Left, 2 Right) rise directly OUT OF the Gift Box in a widened view! */}
      {showLetter && (
        <div
          className="pointer-events-none relative z-20 flex min-h-screen w-full flex-col items-center justify-start px-3 pb-28 pt-4 sm:px-6 sm:pt-6 lg:px-10"
          style={{ perspective: '1400px' }}
        >
          <div className="mx-auto grid w-full max-w-[1380px] grid-cols-1 items-start gap-4 md:grid-cols-[minmax(180px,265px)_minmax(0,510px)_minmax(180px,265px)] md:justify-center md:gap-6 lg:gap-9">
            {/* LEFT 2 PHOTOS — rise out of the gift box and float gracefully on the left */}
            <div className="pointer-events-none order-2 grid grid-cols-2 gap-3 md:order-1 md:flex md:flex-col md:items-end md:gap-5 md:pt-2">
              {GIFT_LETTER_PHOTOS.left.map((photo, idx) => (
                <motion.button
                  key={photo.id}
                  type="button"
                  onClick={() => setZoomedPhoto(photo)}
                  initial={{
                    opacity: 0,
                    x: 210,
                    y: 250,
                    scale: 0.14,
                    rotate: idx === 0 ? -16 : 14,
                  }}
                  animate={{
                    opacity: 1,
                    x: 0,
                    y: 0,
                    scale: 1,
                    rotate: idx === 0 ? -4 : 3.5,
                  }}
                  whileHover={{ scale: 1.05, rotate: 0, zIndex: 30 }}
                  transition={{
                    duration: 1.25,
                    delay: 0.18 + idx * 0.16,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className="pointer-events-auto group relative w-full overflow-hidden rounded-[20px] border-[5px] border-white bg-white p-1.5 shadow-[0_18px_46px_rgba(194,49,107,0.22)] ring-1 ring-[#f4bfd8]/80 transition-shadow hover:shadow-[0_24px_60px_rgba(217,56,122,0.34)] md:max-w-[250px]"
                  aria-label="View photo"
                >
                  <div className="relative overflow-hidden rounded-[14px] bg-[#fdf1f7]">
                    <img
                      src={photo.src}
                      alt={photo.alt}
                      className="h-auto max-h-[26vh] w-full object-contain md:max-h-[28vh]"
                      loading="eager"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/35 to-transparent transition-transform duration-700 group-hover:translate-x-full"
                    />
                  </div>
                </motion.button>
              ))}
            </div>

            {/* CENTER LETTER PAPER — rises straight up from the opened Gift Box */}
            <motion.article
              initial={{ opacity: 0, y: 270, scale: 0.16, rotateX: 38 }}
              animate={{ opacity: 1, y: 0, scale: 1, rotateX: 0 }}
              transition={{
                duration: 1.35,
                ease: [0.16, 1, 0.3, 1],
              }}
              style={{ transformOrigin: 'bottom center' }}
              className="pointer-events-auto relative order-1 mx-auto max-h-[62vh] w-full max-w-lg overflow-y-auto rounded-[26px] border-2 border-[#f3bfd7] bg-[#fffafc] bg-gradient-to-b from-[#fffdfd] via-[#fff7fb] to-[#fdeef6] px-6 py-5 shadow-[0_26px_75px_rgba(194,49,107,0.22)] sm:px-7 sm:py-6 md:order-2"
            >
              {/* English message paragraphs */}
              <div className="space-y-3 text-left text-[13.5px] leading-relaxed text-[#4b1a32] sm:text-[14.5px]">
                {GIFT_MESSAGE.englishParagraphs.map((para, idx) => (
                  <p key={idx}>{para}</p>
                ))}
              </div>

              {/* Arabic closing lines */}
              <div
                dir="rtl"
                className="mt-4 space-y-1.5 text-right text-[15px] font-medium leading-relaxed text-[#7c1d4b] sm:text-base"
              >
                {GIFT_MESSAGE.arabicLines.map((line, idx) => (
                  <p key={idx}>{line}</p>
                ))}
              </div>

              {/* Single Continue button */}
              <div className="mt-5 flex justify-center border-t border-[#f4cfe0] pt-4">
                <button
                  type="button"
                  onClick={handleLeaveMessageScene}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#c82d6f] to-[#ec4899] px-8 py-2.5 text-sm font-semibold text-white shadow-[0_10px_28px_rgba(200,45,111,0.34)] transition-transform duration-200 hover:scale-[1.03] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#c82d6f]"
                >
                  <span className="whitespace-nowrap">{GIFT_MESSAGE.continueButton}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </motion.article>

            {/* RIGHT 2 PHOTOS — rise out of the gift box and float gracefully on the right */}
            <div className="pointer-events-none order-3 grid grid-cols-2 gap-3 md:flex md:flex-col md:items-start md:gap-5 md:pt-2">
              {GIFT_LETTER_PHOTOS.right.map((photo, idx) => (
                <motion.button
                  key={photo.id}
                  type="button"
                  onClick={() => setZoomedPhoto(photo)}
                  initial={{
                    opacity: 0,
                    x: -210,
                    y: 250,
                    scale: 0.14,
                    rotate: idx === 0 ? 16 : -14,
                  }}
                  animate={{
                    opacity: 1,
                    x: 0,
                    y: 0,
                    scale: 1,
                    rotate: idx === 0 ? 4 : -3.5,
                  }}
                  whileHover={{ scale: 1.05, rotate: 0, zIndex: 30 }}
                  transition={{
                    duration: 1.25,
                    delay: 0.24 + idx * 0.16,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className="pointer-events-auto group relative w-full overflow-hidden rounded-[20px] border-[5px] border-white bg-white p-1.5 shadow-[0_18px_46px_rgba(194,49,107,0.22)] ring-1 ring-[#f4bfd8]/80 transition-shadow hover:shadow-[0_24px_60px_rgba(217,56,122,0.34)] md:max-w-[235px]"
                  aria-label="View photo"
                >
                  <div className="relative overflow-hidden rounded-[14px] bg-[#fdf1f7]">
                    <img
                      src={photo.src}
                      alt={photo.alt}
                      className="h-auto max-h-[26vh] w-full object-contain md:max-h-[28vh]"
                      loading="eager"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/35 to-transparent transition-transform duration-700 group-hover:translate-x-full"
                    />
                  </div>
                </motion.button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Optional clean photo lightbox when clicking any of the 4 emerging photos */}
      {zoomedPhoto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#280917]/80 p-4 backdrop-blur-md"
          onClick={() => setZoomedPhoto(null)}
        >
          <div
            className="relative max-h-[88vh] max-w-3xl overflow-hidden rounded-[24px] border-4 border-white bg-white p-2 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setZoomedPhoto(null)}
              aria-label="Close photo"
              className="absolute right-4 top-4 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#3a0d22]/75 text-white transition hover:bg-[#c82d6f]"
            >
              <X className="h-5 w-5" />
            </button>
            <img
              src={zoomedPhoto.src}
              alt={zoomedPhoto.alt}
              className="max-h-[82vh] w-auto rounded-[16px] object-contain"
            />
          </div>
        </div>
      )}
    </section>
  );
};
