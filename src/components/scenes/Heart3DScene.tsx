import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { motion } from 'motion/react';
import {
  createMiniHeartGeometry,
  createRadialGlowTexture,
  detectSoftwareWebGL,
  scheduleAfterDraw,
} from '../../three/webglUtils';

interface Heart3DSceneProps {
  onComplete: () => void;
}

/**
 * Builds one symmetrical half (left: sign = -1, right: sign = +1) of a sculpted 3D heart.
 * Both halves meet flush along x = 0 so they can swing open like magical double doors.
 */
function createHalfHeartGeometry(side: 'left' | 'right'): THREE.ExtrudeGeometry {
  const s = side === 'right' ? 1 : -1;
  const shape = new THREE.Shape();

  if (side === 'right') {
    shape.moveTo(0, -1.65);
    shape.bezierCurveTo(0.28, -1.3, 1.92, -0.22, 1.92, 0.85);
    shape.bezierCurveTo(1.92, 1.72, 0.96, 2.1, 0, 1.15);
    shape.lineTo(0, -1.65);
  } else {
    shape.moveTo(0, -1.65);
    shape.lineTo(0, 1.15);
    shape.bezierCurveTo(-0.96, 2.1, -1.92, 1.72, -1.92, 0.85);
    shape.bezierCurveTo(-1.92, -0.22, -0.28, -1.3, 0, -1.65);
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.42,
    bevelEnabled: true,
    bevelThickness: 0.34,
    bevelSize: 0.22,
    bevelSegments: 9,
    curveSegments: 28,
  });

  // Center strictly on Z while keeping the seam flush at x = 0
  geo.computeBoundingBox();
  if (geo.boundingBox) {
    const zCenter = (geo.boundingBox.min.z + geo.boundingBox.max.z) * 0.5;
    // Pull slightly inward on X so the beveled halves kiss cleanly at x = 0
    geo.translate(-s * 0.2, 0, -zCenter);
  }
  geo.computeVertexNormals();
  return geo;
}

export const Heart3DScene: React.FC<Heart3DSceneProps> = ({ onComplete }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const openRequestedRef = useRef(false);
  const completedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const [stage, setStage] = useState<'approaching' | 'ready' | 'opening'>('approaching');
  const [webglFailed, setWebglFailed] = useState(false);

  const handleOpenHeart = () => {
    if (openRequestedRef.current) return;
    openRequestedRef.current = true;
    setStage('opening');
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
        alpha: false,
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x2a0819);
    scene.fog = new THREE.FogExp2(0x2a0819, 0.044);

    // Mandatory RoomEnvironment reflections for glossy ruby-pink clearcoat
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmrem.dispose();

    const initAspect = Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight);
    let baseCamZ = initAspect < 0.75 ? 10.6 : 7.6;
    const camera = new THREE.PerspectiveCamera(46, initAspect, 0.1, 100);
    camera.position.set(0, 0.15, baseCamZ);

    // Balanced warm/cool romantic studio 3-point lighting
    const hemiLight = new THREE.HemisphereLight(0xffd6ec, 0x3b0c24, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff0f6, 2.2);
    keyLight.position.set(4.5, 6, 6.5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xff4da6, 2.4);
    rimLight.position.set(-5.5, 3, -4.5);
    scene.add(rimLight);

    const coreLight = new THREE.PointLight(0xff85c0, 2.5, 16, 1.4);
    coreLight.position.set(0, 0, 0.4);
    scene.add(coreLight);

    // Master heart assembly group (composite multi-part 3D model)
    const heartMaster = new THREE.Group();
    heartMaster.position.set(0, 0.1, -13);
    heartMaster.scale.setScalar(0.24);
    scene.add(heartMaster);

    const glossyHeartMat = new THREE.MeshPhysicalMaterial({
      color: 0xe62973,
      emissive: 0x5c0a2c,
      emissiveIntensity: 0.45,
      roughness: 0.14,
      metalness: 0.16,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      reflectivity: 0.95,
      sheen: 0.55,
      sheenColor: new THREE.Color(0xffb8db),
    });

    const roseGoldTrimMat = new THREE.MeshStandardMaterial({
      color: 0xffc8dd,
      emissive: 0x6b1d42,
      emissiveIntensity: 0.35,
      metalness: 0.86,
      roughness: 0.22,
    });

    const leftHalfGeo = createHalfHeartGeometry('left');
    const rightHalfGeo = createHalfHeartGeometry('right');
    const seamTrimGeo = new THREE.BoxGeometry(0.055, 2.65, 0.72);

    const leftDoorGroup = new THREE.Group();
    const leftMesh = new THREE.Mesh(leftHalfGeo, glossyHeartMat);
    const leftTrim = new THREE.Mesh(seamTrimGeo, roseGoldTrimMat);
    leftTrim.position.set(-0.03, -0.22, 0);
    leftDoorGroup.add(leftMesh, leftTrim);
    heartMaster.add(leftDoorGroup);

    const rightDoorGroup = new THREE.Group();
    const rightMesh = new THREE.Mesh(rightHalfGeo, glossyHeartMat);
    const rightTrim = new THREE.Mesh(seamTrimGeo, roseGoldTrimMat);
    rightTrim.position.set(0.03, -0.22, 0);
    rightDoorGroup.add(rightMesh, rightTrim);
    heartMaster.add(rightDoorGroup);

    // Inner glowing crystal heart + radiant pink light portal nestled inside
    const innerCoreGeo = createMiniHeartGeometry(0.68);
    const innerCoreMat = new THREE.MeshStandardMaterial({
      color: 0xffe4f1,
      emissive: 0xff6bb5,
      emissiveIntensity: 2.2,
      roughness: 0.12,
      metalness: 0.2,
    });
    const innerCoreMesh = new THREE.Mesh(innerCoreGeo, innerCoreMat);
    innerCoreMesh.position.set(0, -0.05, -0.15);
    heartMaster.add(innerCoreMesh);

    const glowTex = createRadialGlowTexture(
      'rgba(255, 238, 248, 0.96)',
      'rgba(255, 118, 185, 0.42)',
      'rgba(255, 70, 155, 0)'
    );
    const haloMat = new THREE.SpriteMaterial({
      map: glowTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.55,
    });
    const haloSprite = new THREE.Sprite(haloMat);
    haloSprite.scale.set(5.4, 5.4, 1);
    haloSprite.position.set(0, 0, -0.45);
    heartMaster.add(haloSprite);

    // Orbiting cloud of tiny sculpted 3D hearts (InstancedMesh)
    const MINI_COUNT = 82;
    const miniGeo = createMiniHeartGeometry(0.15);
    const miniMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.22,
      metalness: 0.12,
      clearcoat: 0.85,
      emissive: 0x4f0c2b,
      emissiveIntensity: 0.4,
    });
    const miniHearts = new THREE.InstancedMesh(miniGeo, miniMat, MINI_COUNT);
    miniHearts.frustumCulled = false;

    const paletteHex = [0xff8ec4, 0xff5fa2, 0xffc2df, 0xf43f8e, 0xffe0ef];
    const orbitData = Array.from({ length: MINI_COUNT }, (_, i) => {
      const radius = 2.6 + Math.random() * 5.6;
      const theta = (i / MINI_COUNT) * Math.PI * 2 + Math.random() * 0.5;
      const yOffset = (Math.random() - 0.5) * 5.8;
      const speed = 0.16 + Math.random() * 0.32;
      const scale = 0.55 + Math.random() * 1.15;
      const bobPhase = Math.random() * Math.PI * 2;
      miniHearts.setColorAt(i, new THREE.Color(paletteHex[i % paletteHex.length]));
      return { radius, theta, yOffset, speed, scale, bobPhase };
    });
    if (miniHearts.instanceColor) miniHearts.instanceColor.needsUpdate = true;
    scene.add(miniHearts);

    // Pre-allocated animation loop math objects (zero GC per frame)
    const dummy = new THREE.Object3D();
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const pointerParallax = { x: 0, y: 0 };

    const onPointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerParallax.x = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      pointerParallax.y = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    };

    const onPointerDown = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects([leftMesh, rightMesh, innerCoreMesh], false);
      if (hits.length > 0 || readyNotified) {
        handleOpenHeart();
      }
    };

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove, { passive: true });
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);

    const onResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      const nextAspect = w / h;
      baseCamZ = nextAspect < 0.75 ? 10.6 : 7.6;
      camera.aspect = nextAspect;
      if (!openRequestedRef.current) {
        camera.position.z = baseCamZ;
      }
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
    let openProgress = 0;
    let readyNotified = false;

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      elapsed += dt;

      // 1. Heart approaches camera from the dreamy pink distance
      const approachT = Math.min(1, elapsed / 2.2);
      const easedApproach = 1 - Math.pow(1 - approachT, 3);
      if (approachT >= 0.85 && !readyNotified) {
        readyNotified = true;
        setStage((prev) => (prev === 'approaching' ? 'ready' : prev));
      }

      // 2. Realistic double-pulse heartbeat ("lub-dub")
      const beatCycle = (elapsed * 1.18) % 1.0;
      const pulse1 = Math.exp(-Math.pow((beatCycle - 0.16) * 14, 2)) * 0.085;
      const pulse2 = Math.exp(-Math.pow((beatCycle - 0.34) * 16, 2)) * 0.055;
      const beatBoost = (pulse1 + pulse2) * (1 - openProgress * 0.7);

      const targetScale = (0.24 + easedApproach * 0.78) * (1 + beatBoost);
      heartMaster.scale.setScalar(targetScale);
      heartMaster.position.z = -13 + easedApproach * 13;
      heartMaster.position.y = 0.12 + Math.sin(elapsed * 1.4) * 0.12;

      // Gentle pointer-reactive sway while closed
      const targetRotY = pointerParallax.x * 0.28 * (1 - openProgress);
      const targetRotX = pointerParallax.y * 0.14 * (1 - openProgress);
      heartMaster.rotation.y = THREE.MathUtils.damp(heartMaster.rotation.y, targetRotY, 3.5, dt);
      heartMaster.rotation.x = THREE.MathUtils.damp(heartMaster.rotation.x, targetRotX, 3.5, dt);

      // 3. Glow rises gently as heart beats, then blooms dramatically on opening
      glossyHeartMat.emissiveIntensity = 0.42 + beatBoost * 3.8 + openProgress * 0.9;
      coreLight.intensity = 2.4 + beatBoost * 18 + openProgress * 11;
      haloMat.opacity = Math.min(1, 0.5 + beatBoost * 2.5 + openProgress * 0.55);
      const haloScale = 5.2 + beatBoost * 10 + openProgress * 9.5;
      haloSprite.scale.set(haloScale, haloScale, 1);

      innerCoreMesh.rotation.y = elapsed * 1.3;
      innerCoreMesh.scale.setScalar(0.85 + beatBoost * 2 + openProgress * 0.6);

      // 4. Symmetrical two-half door opening animation + fly-through camera!
      if (openRequestedRef.current) {
        openProgress = Math.min(1, openProgress + dt * 0.52);
        const smoothOpen =
          openProgress < 0.5
            ? 2 * openProgress * openProgress
            : 1 - Math.pow(-2 * openProgress + 2, 2) / 2;

        // Symmetrical separation & majestic outward hinge swing
        leftDoorGroup.position.x = -smoothOpen * 2.35;
        leftDoorGroup.rotation.y = -smoothOpen * 1.18;

        rightDoorGroup.position.x = smoothOpen * 2.35;
        rightDoorGroup.rotation.y = smoothOpen * 1.18;

        // Camera glides smoothly right through the opening heart portal
        camera.position.z = THREE.MathUtils.lerp(baseCamZ, 0.65, Math.pow(smoothOpen, 1.35));
        camera.fov = THREE.MathUtils.lerp(46, 68, smoothOpen);
        camera.updateProjectionMatrix();

        if (openProgress >= 0.96 && !completedRef.current) {
          completedRef.current = true;
          onCompleteRef.current();
        }
      }

      // 5. Animate orbiting tiny 3D hearts around the giant heart
      for (let i = 0; i < MINI_COUNT; i++) {
        const d = orbitData[i];
        const angle = d.theta + elapsed * d.speed;
        const spread = 1 + openProgress * 0.85;
        dummy.position.set(
          Math.cos(angle) * d.radius * spread,
          d.yOffset + Math.sin(elapsed * 1.2 + d.bobPhase) * 0.35,
          Math.sin(angle) * d.radius * spread - 1.2
        );
        dummy.rotation.set(
          Math.sin(elapsed * 0.8 + d.bobPhase) * 0.3,
          -angle + Math.PI * 0.5,
          Math.cos(elapsed * 0.7 + d.bobPhase) * 0.25
        );
        dummy.scale.setScalar(d.scale * (0.65 + easedApproach * 0.35));
        dummy.updateMatrix();
        miniHearts.setMatrixAt(i, dummy.matrix);
      }
      miniHearts.instanceMatrix.needsUpdate = true;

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

      leftHalfGeo.dispose();
      rightHalfGeo.dispose();
      seamTrimGeo.dispose();
      innerCoreGeo.dispose();
      miniGeo.dispose();
      glossyHeartMat.dispose();
      roseGoldTrimMat.dispose();
      innerCoreMat.dispose();
      haloMat.dispose();
      miniMat.dispose();
      glowTex.dispose();
      envRT.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <section className="relative h-screen w-full overflow-hidden bg-[#2a0819]">
      {/* Dedicated isolated WebGL canvas container (zero sibling HUD interference) */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full cursor-pointer" />

      {/* Graceful fallback if WebGL is unavailable */}
      {webglFailed && (
        <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-b from-[#49102c] to-[#230615]">
          <div className="text-center">
            <p className="font-editorial text-4xl text-[#ffd4e8]">My Heart Opens for You</p>
          </div>
        </div>
      )}

      {/* Luminous pink-pearl light bloom as we glide through the open heart into the Memories gallery */}
      <motion.div
        aria-hidden="true"
        initial={false}
        animate={{ opacity: stage === 'opening' ? 1 : 0 }}
        transition={{ duration: 1.5, delay: 0.65, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-none fixed inset-0 z-30 bg-gradient-to-b from-[#fff5fa] via-[#fce4ef] to-[#f9d2e5]"
      />
    </section>
  );
};
