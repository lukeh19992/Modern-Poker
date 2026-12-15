import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { blobMaterial, GEO, toon } from './materials';
import { MergeStatic } from './MergeStatic';
import { Part } from './Part';
import { TABLE_R, TABLE_Y } from './layout';

const ISLAND_R = 6.4;

function waterTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(128, 128, 20, 128, 128, 128);
  grad.addColorStop(0, '#7fe0ff');
  grad.addColorStop(0.25, '#4cc4f2');
  grad.addColorStop(1, '#2a9fe0');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function Water() {
  const foam = useRef<THREE.Mesh>(null!);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ map: waterTexture() }), []);
  const foamMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.7 }), []);
  const ringGeo = useMemo(() => new THREE.RingGeometry(ISLAND_R + 0.05, ISLAND_R + 0.45, 64), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const s = 1 + Math.sin(t * 1.3) * 0.015;
    foam.current.scale.set(s, s, 1);
    foamMat.opacity = 0.55 + Math.sin(t * 1.3) * 0.15;
  });
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.8, 0]} material={mat}>
        <circleGeometry args={[60, 64]} />
      </mesh>
      <mesh ref={foam} rotation-x={-Math.PI / 2} position={[0, -0.78, 0]} geometry={ringGeo} material={foamMat} />
    </group>
  );
}

function Tree({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  return (
    <group position={position} scale={scale}>
      <Part geo="cylinder" color="#8b5a2b" scale={[0.12, 0.45, 0.12]} position={[0, 0.45, 0]} outline={0.02} />
      <Part color="#3fa34d" scale={[0.6, 0.5, 0.6]} position={[0, 1.15, 0]} />
      <Part color="#4cbb5a" scale={[0.42, 0.36, 0.42]} position={[0.25, 1.45, 0.1]} />
      <Part color="#4cbb5a" scale={[0.38, 0.32, 0.38]} position={[-0.28, 1.35, -0.05]} />
    </group>
  );
}

function Bush({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  return (
    <group position={position} scale={scale}>
      <Part color="#45ad4f" scale={[0.36, 0.28, 0.36]} position={[0, 0.18, 0]} outline={0.025} />
      <Part color="#56c25f" scale={[0.26, 0.22, 0.26]} position={[0.25, 0.14, 0.08]} outline={0.025} />
      <Part color="#3e9e48" scale={[0.24, 0.2, 0.24]} position={[-0.24, 0.12, 0.05]} outline={0.025} />
      <Part color="#ff6b8a" scale={0.05} position={[0.1, 0.42, 0.2]} outline={0.01} />
      <Part color="#ffd23f" scale={0.045} position={[-0.15, 0.34, 0.22]} outline={0.01} />
    </group>
  );
}

function Rock({ position, scale = 1, rot = 0 }: { position: [number, number, number]; scale?: number; rot?: number }) {
  return <Part geo="dodeca" color="#a8a196" scale={[0.3 * scale, 0.2 * scale, 0.26 * scale]} position={position} rotation={[0, rot, 0]} outline={0.02} />;
}

function Cloud({ position, scale = 1, speed = 0.05 }: { position: [number, number, number]; scale?: number; speed?: number }) {
  const g = useRef<THREE.Group>(null!);
  const base = useMemo(() => new THREE.Vector3(...position), [position]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime * speed;
    g.current.position.set(base.x + Math.sin(t) * 1.5, base.y + Math.sin(t * 2.3) * 0.15, base.z);
  });
  const m = toon('#ffffff');
  return (
    <group ref={g} scale={scale}>
      <MergeStatic>
        <mesh geometry={GEO.sphere} material={m} scale={[1.1, 0.7, 0.8]} />
        <mesh geometry={GEO.sphere} material={m} scale={[0.8, 0.6, 0.7]} position={[0.95, -0.1, 0.1]} />
        <mesh geometry={GEO.sphere} material={m} scale={[0.75, 0.55, 0.65]} position={[-0.95, -0.12, 0]} />
        <mesh geometry={GEO.sphere} material={m} scale={[0.6, 0.55, 0.55]} position={[0.3, 0.4, 0]} />
      </MergeStatic>
    </group>
  );
}

/** All paving stones in one draw call. */
function Stones({ stones }: { stones: { p: [number, number, number]; r: number; s: number }[] }) {
  const ref = useRef<THREE.InstancedMesh>(null!);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const c = new THREE.Color();
    stones.forEach((st, i) => {
      q.setFromEuler(new THREE.Euler(0, st.r, 0));
      m.compose(new THREE.Vector3(...st.p), q, new THREE.Vector3(0.3 * st.s, 0.05, 0.2 * st.s));
      ref.current.setMatrixAt(i, m);
      ref.current.setColorAt(i, c.set(i % 2 ? '#bfb5a4' : '#cbc2b2'));
    });
    ref.current.instanceMatrix.needsUpdate = true;
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
  }, [stones]);
  return <instancedMesh ref={ref} args={[GEO.cylinder, toon('#ffffff'), stones.length]} />;
}

export function World() {
  const blob = useMemo(() => blobMaterial(), []);
  const stones = useMemo(() => {
    const out: { p: [number, number, number]; r: number; s: number }[] = [];
    for (let i = 0; i < 34; i++) {
      const a = (i / 34) * Math.PI * 2;
      out.push({ p: [Math.cos(a) * 4.22, 0.02, Math.sin(a) * 4.22], r: a, s: 0.85 + ((i * 37) % 10) / 40 });
    }
    return out;
  }, []);
  const ringGeo = useMemo(() => new THREE.RingGeometry(TABLE_R - 0.2, 4.15, 64), []);

  return (
    <group>
      <Water />
      <MergeStatic>
      {/* The floating island */}
      <mesh geometry={GEO.cylinder} material={toon('#71c447')} scale={[ISLAND_R, 0.16, ISLAND_R]} position={[0, -0.16, 0]} />
      <mesh geometry={GEO.cylinder} material={toon('#5aa83a')} scale={[ISLAND_R + 0.08, 0.1, ISLAND_R + 0.08]} position={[0, -0.32, 0]} />
      <mesh geometry={GEO.cone} material={toon('#9a6532')} scale={[ISLAND_R, 1.2, ISLAND_R]} position={[0, -1.6, 0]} rotation={[Math.PI, 0, 0]} />
      <mesh geometry={GEO.cone} material={toon('#7d4f26')} scale={[ISLAND_R * 0.55, 1.1, ISLAND_R * 0.55]} position={[0, -3.1, 0]} rotation={[Math.PI, 0, 0]} />

      {/* Stone plaza around the table */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.006, 0]} geometry={ringGeo} material={toon('#d9d0c0')} />
      <Stones stones={stones} />
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.012, 0]} material={blob} scale={[3.3, 3.3, 1]}>
        <planeGeometry args={[2, 2]} />
      </mesh>

      {/* Scenery around the edge */}
      <Tree position={[-4.6, 0, -3.6]} scale={1.05} />
      <Tree position={[4.9, 0, -3.1]} scale={0.9} />
      <Tree position={[0.6, 0, -5.4]} scale={1.15} />
      <Bush position={[-5.4, 0, -0.6]} />
      <Bush position={[5.5, 0, 0.4]} scale={0.9} />
      <Bush position={[-3.2, 0, -5.0]} scale={0.8} />
      <Bush position={[3.0, 0, -5.2]} scale={0.95} />
      <Bush position={[-5.0, 0, 2.6]} scale={0.85} />
      <Bush position={[5.1, 0, 2.9]} scale={0.8} />
      <Rock position={[-2.2, 0.08, -5.6]} scale={1.2} rot={0.4} />
      <Rock position={[4.2, 0.08, -4.6]} scale={0.9} rot={1.2} />
      <Rock position={[-5.8, 0.06, 1.0]} scale={0.8} rot={2.2} />
      </MergeStatic>

      {/* Clouds drifting below and around the island */}
      <Cloud position={[-11, -2.5, -10]} scale={1.6} speed={0.06} />
      <Cloud position={[12, -1.5, -14]} scale={2} speed={0.04} />
      <Cloud position={[-14, 1.5, -22]} scale={2.4} speed={0.03} />
      <Cloud position={[9, -4, 4]} scale={1.3} speed={0.07} />
      <Cloud position={[-9, -4.5, 6]} scale={1.2} speed={0.05} />
    </group>
  );
}

const rimGeo = new THREE.TorusGeometry(TABLE_R, 0.17, 14, 72);
const trimGeo = new THREE.TorusGeometry(TABLE_R - 0.2, 0.028, 8, 72);
const innerGeo = new THREE.TorusGeometry(1.08, 0.022, 8, 64);

export function TableModel() {
  const blob = useMemo(() => blobMaterial(), []);
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.014, 0]} material={blob} scale={[2.2, 2.2, 1]}>
        <planeGeometry args={[2, 2]} />
      </mesh>
      <MergeStatic>
      <Part geo="cylinder" color="#8b8178" scale={[0.95, 0.07, 0.95]} position={[0, 0.07, 0]} />
      <Part geo="cylinder" color="#a39b91" scale={[0.5, 0.36, 0.5]} position={[0, 0.42, 0]} />
      <Part geo="cylinder" color="#2f9e4f" scale={[TABLE_R, 0.08, TABLE_R]} position={[0, TABLE_Y - 0.08, 0]} outline={0.04} />
      <mesh geometry={rimGeo} material={toon('#23733a')} rotation={[Math.PI / 2, 0, 0]} position={[0, TABLE_Y - 0.03, 0]} />
      <mesh geometry={trimGeo} material={toon('#f2c94c', '#c99a1a', 0.2)} rotation={[Math.PI / 2, 0, 0]} position={[0, TABLE_Y + 0.004, 0]} scale={[1, 1, 0.3]} />
      <mesh geometry={innerGeo} material={toon('#3fb760')} rotation={[Math.PI / 2, 0, 0]} position={[0, TABLE_Y + 0.003, -0.12]} scale={[1, 1, 0.3]} />
      </MergeStatic>
    </group>
  );
}
