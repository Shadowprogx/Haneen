import * as THREE from 'three';

/**
 * Detects software WebGL renderers (SwiftShader, llvmpipe, WARP) from the GPU renderer string.
 * Used strictly for rendering cost tuning (pixel ratio, antialias, shadows, frame pacing).
 */
export function detectSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

/**
 * Software-WebGL-safe frame pacing helper using fenceSync so CPU draw finishes cleanly.
 */
export function scheduleAfterDraw(
  renderer: THREE.WebGLRenderer,
  cb: () => void,
  setTimer: (id: number) => void
): void {
  const gl = renderer.getContext() as WebGL2RenderingContext;
  if (gl && typeof gl.fenceSync === 'function') {
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        setTimer(window.setTimeout(poll, 5));
      } else {
        if (sync) gl.deleteSync(sync);
        setTimer(window.setTimeout(cb, 80));
      }
    };
    setTimer(window.setTimeout(poll, 5));
  } else {
    setTimer(window.setTimeout(cb, 80));
  }
}

/**
 * Builds a smooth sculpted 3D heart ExtrudeGeometry centered at origin.
 */
export function createMiniHeartGeometry(scale = 0.14): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.75 * scale);
  shape.bezierCurveTo(
    0.15 * scale, -0.58 * scale,
    0.88 * scale, -0.05 * scale,
    0.88 * scale, 0.42 * scale
  );
  shape.bezierCurveTo(
    0.88 * scale, 0.85 * scale,
    0.42 * scale, 1.02 * scale,
    0, 0.56 * scale
  );
  shape.bezierCurveTo(
    -0.42 * scale, 1.02 * scale,
    -0.88 * scale, 0.85 * scale,
    -0.88 * scale, 0.42 * scale
  );
  shape.bezierCurveTo(
    -0.88 * scale, -0.05 * scale,
    -0.15 * scale, -0.58 * scale,
    0, -0.75 * scale
  );

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.22 * scale,
    bevelEnabled: true,
    bevelThickness: 0.12 * scale,
    bevelSize: 0.1 * scale,
    bevelSegments: 4,
    curveSegments: 16,
  });
  geo.center();
  return geo;
}

/**
 * Creates a soft radial glow / contact shadow CanvasTexture (zero external URLs).
 */
export function createRadialGlowTexture(
  innerRgba: string,
  midRgba: string,
  outerRgba = 'rgba(255, 255, 255, 0)'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 8, 128, 128, 124);
  grad.addColorStop(0, innerRgba);
  grad.addColorStop(0.45, midRgba);
  grad.addColorStop(1, outerRgba);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
