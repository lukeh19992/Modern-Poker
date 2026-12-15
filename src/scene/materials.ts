import * as THREE from 'three';

/** Three-step toon ramp: flat cartoon shading like a mobile strategy game. */
function makeGradient(): THREE.DataTexture {
  const steps = new Uint8Array([110, 110, 110, 255, 190, 190, 190, 255, 255, 255, 255, 255]);
  const tex = new THREE.DataTexture(steps, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

export const gradientMap = makeGradient();

const toonCache = new Map<string, THREE.MeshToonMaterial>();

export function toon(color: string, emissive?: string, emissiveIntensity = 0.6): THREE.MeshToonMaterial {
  const key = `${color}|${emissive ?? ''}|${emissiveIntensity}`;
  let m = toonCache.get(key);
  if (!m) {
    m = new THREE.MeshToonMaterial({ color, gradientMap });
    if (emissive) {
      m.emissive = new THREE.Color(emissive);
      m.emissiveIntensity = emissiveIntensity;
    }
    toonCache.set(key, m);
  }
  return m;
}

const basicCache = new Map<string, THREE.MeshBasicMaterial>();
export function basic(color: string, opacity = 1): THREE.MeshBasicMaterial {
  const key = `${color}|${opacity}`;
  let m = basicCache.get(key);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });
    basicCache.set(key, m);
  }
  return m;
}

export const OUTLINE_COLOR = '#2b1d3d';
export const outlineMat = new THREE.MeshBasicMaterial({ color: OUTLINE_COLOR, side: THREE.BackSide });

/** Unit-sized shared geometries (radius 1, half-height 1) so outlines can be a fixed thickness. */
export const GEO = {
  sphere: new THREE.SphereGeometry(1, 22, 16),
  sphereLo: new THREE.SphereGeometry(1, 12, 8),
  cylinder: new THREE.CylinderGeometry(1, 1, 2, 24),
  cone: new THREE.ConeGeometry(1, 2, 20),
  box: new THREE.BoxGeometry(2, 2, 2),
  torus: new THREE.TorusGeometry(1, 0.28, 12, 32),
  ico: new THREE.IcosahedronGeometry(1, 0),
  dodeca: new THREE.DodecahedronGeometry(1, 0),
  octa: new THREE.OctahedronGeometry(1, 0),
  hemi: new THREE.SphereGeometry(1, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2),
  chip: new THREE.CylinderGeometry(1, 1, 2, 18),
};

/** Soft round shadow texture used under characters, pets and the table. */
function makeBlob(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(20,40,20,0.55)');
  grad.addColorStop(0.6, 'rgba(20,40,20,0.25)');
  grad.addColorStop(1, 'rgba(20,40,20,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

let blobTex: THREE.CanvasTexture | null = null;
export function blobMaterial(): THREE.MeshBasicMaterial {
  if (!blobTex) blobTex = makeBlob();
  return new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false });
}
