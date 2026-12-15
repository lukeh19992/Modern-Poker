/**
 * DOM labels pinned to 3D points (name plates, bets, pot). The scene publishes
 * world positions; one projector updates every label's CSS transform each frame,
 * so labels never cause React re-renders.
 */

import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

export const anchors = new Map<string, THREE.Vector3>();
const labels = new Map<string, HTMLElement>();
const v = new THREE.Vector3();

export function setAnchor(key: string, pos: [number, number, number]): void {
  const cur = anchors.get(key);
  if (cur) cur.set(pos[0], pos[1], pos[2]);
  else anchors.set(key, new THREE.Vector3(pos[0], pos[1], pos[2]));
}

export function clearAnchors(prefix?: string): void {
  if (!prefix) anchors.clear();
  else for (const k of [...anchors.keys()]) if (k.startsWith(prefix)) anchors.delete(k);
}

/** Ref callback for a DOM element that should follow anchor `key`. */
export function bindLabel(key: string) {
  return (el: HTMLElement | null) => {
    if (el) labels.set(key, el);
    else labels.delete(key);
  };
}

/** Screen position of an anchor (for things like drawing a target picker). */
export function projectAnchor(key: string, camera: THREE.Camera, w: number, h: number): { x: number; y: number } | null {
  const p = anchors.get(key);
  if (!p) return null;
  v.copy(p).project(camera);
  return { x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h };
}

export function LabelProjector() {
  const size = useThree((s) => s.size);
  useFrame(({ camera }) => {
    for (const [key, el] of labels) {
      const p = anchors.get(key);
      if (!p) {
        el.style.visibility = 'hidden';
        continue;
      }
      v.copy(p).project(camera);
      const x = (v.x * 0.5 + 0.5) * size.width;
      const y = (-v.y * 0.5 + 0.5) * size.height;
      const dy = el.dataset.align === 'bottom' ? '-100%' : '-50%';
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, ${dy})`;
      el.style.visibility = v.z < 1 ? 'visible' : 'hidden';
    }
  });
  return null;
}
