import { forwardRef } from 'react';
import type * as THREE from 'three';
import { GEO, outlineMat, toon } from './materials';

type Vec3 = [number, number, number];

export interface PartProps {
  geo?: keyof typeof GEO;
  color: string;
  emissive?: string;
  emissiveIntensity?: number;
  /** Semi-axes (unit geometry is scaled by these). */
  scale?: number | Vec3;
  position?: Vec3;
  rotation?: Vec3;
  /** Outline thickness in world units; 0 for none. */
  outline?: number;
  flat?: boolean;
}

/**
 * A toon-shaded primitive with an optional "inverted hull" outline: a slightly
 * bigger copy rendered back-faces-only in a dark colour, which gives the thick
 * cartoon outline.
 */
export const Part = forwardRef<THREE.Group, PartProps>(function Part(
  { geo = 'sphere', color, emissive, emissiveIntensity, scale = 1, position, rotation, outline = 0.03 },
  ref,
) {
  const s: Vec3 = typeof scale === 'number' ? [scale, scale, scale] : scale;
  const o: Vec3 = [s[0] + outline, s[1] + outline, s[2] + outline];
  return (
    <group ref={ref} position={position} rotation={rotation}>
      <mesh geometry={GEO[geo]} material={toon(color, emissive, emissiveIntensity)} scale={s} />
      {outline > 0 && <mesh geometry={GEO[geo]} material={outlineMat} scale={o} />}
    </group>
  );
});
