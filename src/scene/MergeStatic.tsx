import { useLayoutEffect, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { gradientMap, outlineMat } from './materials';

const vertexToon = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap });

/**
 * Performance helper: once its children mount, merges every plain toon-shaded
 * mesh (and every outline shell) beneath it into one mesh each, coloured per
 * vertex, and hides the originals. A character made of 30 primitives then
 * costs a handful of draw calls instead of 30+. Groups marked
 * `userData.dynamic` (things that animate on their own) are left alone.
 */
export function MergeStatic({ children }: { children: ReactNode }) {
  const ref = useRef<THREE.Group>(null!);
  useLayoutEffect(() => {
    const root = ref.current;
    root.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
    const fills: THREE.BufferGeometry[] = [];
    const lines: THREE.BufferGeometry[] = [];
    const fillMeshes: THREE.Object3D[] = [];
    const lineMeshes: THREE.Object3D[] = [];
    const hidden: THREE.Object3D[] = [];
    const rel = new THREE.Matrix4();

    const take = (mesh: THREE.Mesh, withColor: THREE.Color | null) => {
      rel.multiplyMatrices(inv, mesh.matrixWorld);
      let g = mesh.geometry.clone();
      if (g.index) g = g.toNonIndexed();
      g.deleteAttribute('uv');
      g.applyMatrix4(rel);
      if (withColor) {
        const n = g.getAttribute('position').count;
        const col = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) {
          col[i * 3] = withColor.r;
          col[i * 3 + 1] = withColor.g;
          col[i * 3 + 2] = withColor.b;
        }
        g.setAttribute('color', new THREE.BufferAttribute(col, 3));
        fills.push(g);
        fillMeshes.push(mesh);
      } else {
        lines.push(g);
        lineMeshes.push(mesh);
      }
    };

    const walk = (o: THREE.Object3D) => {
      if (o !== root && o.userData.dynamic) return;
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh && !(mesh as unknown as THREE.InstancedMesh).isInstancedMesh && mesh.visible) {
        const mat = mesh.material as THREE.Material;
        if (mat === outlineMat) take(mesh, null);
        else if (mat instanceof THREE.MeshToonMaterial && mat.emissive.getHex() === 0 && !mat.map && !mat.transparent) take(mesh, mat.color);
      }
      for (const c of o.children) walk(c);
    };
    walk(root);

    const added: THREE.Mesh[] = [];
    // If a merge fails for any reason, the originals simply stay visible.
    const fillGeo = fills.length > 1 ? mergeGeometries(fills, false) : null;
    if (fillGeo) {
      added.push(new THREE.Mesh(fillGeo, vertexToon));
      hidden.push(...fillMeshes);
    }
    const lineGeo = lines.length > 1 ? mergeGeometries(lines, false) : null;
    if (lineGeo) {
      added.push(new THREE.Mesh(lineGeo, outlineMat));
      hidden.push(...lineMeshes);
    }
    for (const g of [...fills, ...lines]) g.dispose();
    for (const m of added) root.add(m);
    for (const h of hidden) h.visible = false;
    return () => {
      for (const m of added) {
        root.remove(m);
        m.geometry.dispose();
      }
      for (const h of hidden) h.visible = true;
    };
  }, []);
  return <group ref={ref}>{children}</group>;
}
