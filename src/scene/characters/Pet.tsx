import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';
import type { PetId } from '../../config/balance';
import type { Reaction } from '../../state/store';
import { GEO, toon } from '../materials';
import { MergeStatic } from '../MergeStatic';
import { Part } from '../Part';

const pupil = toon('#1b1430');
const white = toon('#ffffff');

function Eyes({ x, y, z, s = 1 }: { x: number; y: number; z: number; s?: number }) {
  return (
    <>
      {[-1, 1].map((side) => (
        <group key={side} position={[side * x, y, z]} scale={s}>
          <mesh geometry={GEO.sphere} material={white} scale={[0.04, 0.048, 0.025]} />
          <mesh geometry={GEO.sphereLo} material={pupil} scale={0.025} position={[0, -0.004, 0.017]} />
        </group>
      ))}
    </>
  );
}

function Bulldog() {
  const tan = '#c08046';
  const light = '#e8c08a';
  return (
    <>
      <Part color={tan} scale={[0.24, 0.22, 0.27]} position={[0, 0.22, -0.02]} rotation={[-0.35, 0, 0]} />
      <Part color={light} scale={[0.15, 0.15, 0.08]} position={[0, 0.26, 0.19]} outline={0.015} />
      {[-1, 1].map((s) => (
        <group key={s}>
          <Part geo="cylinder" color={tan} scale={[0.05, 0.1, 0.05]} position={[s * 0.1, 0.1, 0.16]} outline={0.015} />
          <Part color={light} scale={[0.065, 0.045, 0.07]} position={[s * 0.1, 0.02, 0.19]} outline={0.015} />
        </group>
      ))}
      <Part geo="torus" color="#2b2b33" scale={[0.19, 0.19, 0.26]} rotation={[Math.PI / 2 - 0.2, 0, 0]} position={[0, 0.37, 0.05]} outline={0.012} />
      {Array.from({ length: 6 }, (_, i) => {
        const a = Math.PI * (0.12 + (i / 5) * 0.76);
        return (
          <Part
            key={i}
            geo="cone"
            color="#d9dde3"
            scale={[0.025, 0.045, 0.025]}
            position={[Math.cos(a) * 0.235, 0.37, Math.sin(a) * 0.235 + 0.05]}
            rotation={[0, -a, -Math.PI / 2]}
            outline={0.01}
          />
        );
      })}
      <group position={[0, 0.52, 0.1]}>
        <Part color={tan} scale={[0.24, 0.21, 0.22]} />
        <Part color={light} scale={[0.16, 0.1, 0.1]} position={[0, -0.06, 0.17]} outline={0.015} />
        <Part color={light} scale={0.08} position={[-0.07, -0.1, 0.17]} outline={0.012} />
        <Part color={light} scale={0.08} position={[0.07, -0.1, 0.17]} outline={0.012} />
        <Part color="#2b1d1d" scale={[0.055, 0.035, 0.03]} position={[0, -0.005, 0.26]} outline={0} />
        <Part color="#8a5426" scale={[0.08, 0.06, 0.03]} position={[-0.2, 0.14, 0]} rotation={[0, 0, 0.6]} outline={0.015} />
        <Part color="#8a5426" scale={[0.08, 0.06, 0.03]} position={[0.2, 0.14, 0]} rotation={[0, 0, -0.6]} outline={0.015} />
        <Eyes x={0.09} y={0.05} z={0.185} />
        <Part geo="box" color="#5a3416" scale={[0.05, 0.012, 0.012]} position={[-0.09, 0.11, 0.2]} rotation={[0, 0, -0.4]} outline={0} />
        <Part geo="box" color="#5a3416" scale={[0.05, 0.012, 0.012]} position={[0.09, 0.11, 0.2]} rotation={[0, 0, 0.4]} outline={0} />
      </group>
    </>
  );
}

function Phoenix({ wingL, wingR }: { wingL: React.RefObject<THREE.Group | null>; wingR: React.RefObject<THREE.Group | null> }) {
  return (
    <group position={[0, 0.75, 0]}>
      <Part color="#ff7a1a" emissive="#ff4d00" emissiveIntensity={0.2} scale={[0.17, 0.17, 0.2]} />
      <Part color="#ffd23f" scale={[0.12, 0.13, 0.08]} position={[0, -0.02, 0.13]} outline={0.015} />
      <group position={[0, 0.2, 0.08]}>
        <Part color="#ff7a1a" emissive="#ff4d00" emissiveIntensity={0.2} scale={0.13} />
        <Part geo="cone" color="#ffc21a" scale={[0.04, 0.06, 0.04]} position={[0, -0.02, 0.15]} rotation={[Math.PI / 2, 0, 0]} outline={0.012} />
        <Part geo="cone" color="#ff3b1a" emissive="#ff2200" emissiveIntensity={0.3} scale={[0.04, 0.09, 0.04]} position={[0, 0.16, -0.02]} rotation={[-0.3, 0, 0]} outline={0.012} />
        <Part geo="cone" color="#ff3b1a" emissive="#ff2200" emissiveIntensity={0.3} scale={[0.035, 0.07, 0.035]} position={[0.06, 0.13, -0.03]} rotation={[-0.3, 0, -0.5]} outline={0.012} />
        <Part geo="cone" color="#ff3b1a" emissive="#ff2200" emissiveIntensity={0.3} scale={[0.035, 0.07, 0.035]} position={[-0.06, 0.13, -0.03]} rotation={[-0.3, 0, 0.5]} outline={0.012} />
        <Eyes x={0.055} y={0.03} z={0.11} s={0.9} />
      </group>
      <group ref={wingL} position={[-0.14, 0.05, -0.02]} userData={{ dynamic: true }}>
        <Part color="#ff4d1a" emissive="#ff2200" emissiveIntensity={0.2} scale={[0.22, 0.035, 0.12]} position={[-0.16, 0, 0]} outline={0.015} />
      </group>
      <group ref={wingR} position={[0.14, 0.05, -0.02]} userData={{ dynamic: true }}>
        <Part color="#ff4d1a" emissive="#ff2200" emissiveIntensity={0.2} scale={[0.22, 0.035, 0.12]} position={[0.16, 0, 0]} outline={0.015} />
      </group>
      {[-0.06, 0, 0.06].map((x, i) => (
        <Part key={i} geo="cone" color={i === 1 ? '#ffd23f' : '#ff4d1a'} scale={[0.035, 0.12, 0.035]} position={[x, -0.1, -0.2]} rotation={[-2.2, 0, x * 3]} outline={0.012} />
      ))}
    </group>
  );
}

function Turtle() {
  return (
    <>
      <Part geo="cylinder" color="#2f7040" scale={[0.3, 0.03, 0.34]} position={[0, 0.09, 0]} outline={0.015} />
      <Part geo="hemi" color="#3e8f4f" scale={[0.28, 0.22, 0.32]} position={[0, 0.1, 0]} />
      <Part color="#5fb36e" scale={[0.08, 0.03, 0.09]} position={[0, 0.31, 0]} outline={0.01} />
      <Part color="#5fb36e" scale={[0.06, 0.025, 0.07]} position={[0.14, 0.24, 0.1]} rotation={[0.4, 0, -0.5]} outline={0.01} />
      <Part color="#5fb36e" scale={[0.06, 0.025, 0.07]} position={[-0.14, 0.24, -0.1]} rotation={[-0.4, 0, 0.5]} outline={0.01} />
      {[
        [0.2, 0.22],
        [-0.2, 0.22],
        [0.2, -0.2],
        [-0.2, -0.2],
      ].map(([x, z], i) => (
        <Part key={i} color="#8fd16a" scale={[0.07, 0.05, 0.08]} position={[x, 0.04, z]} outline={0.012} />
      ))}
      <group position={[0, 0.15, 0.34]}>
        <Part color="#8fd16a" scale={[0.12, 0.1, 0.12]} />
        <Eyes x={0.055} y={0.03} z={0.095} s={0.9} />
      </group>
    </>
  );
}

function Fox({ tail }: { tail: React.RefObject<THREE.Group | null> }) {
  const orange = '#ff8a2b';
  return (
    <>
      <Part color={orange} scale={[0.17, 0.2, 0.22]} position={[0, 0.2, 0]} rotation={[-0.3, 0, 0]} />
      <Part color="#ffffff" scale={[0.1, 0.13, 0.06]} position={[0, 0.25, 0.15]} outline={0.012} />
      {[-1, 1].map((s) => (
        <Part key={s} geo="cylinder" color="#5a2e12" scale={[0.035, 0.09, 0.035]} position={[s * 0.07, 0.08, 0.13]} outline={0.012} />
      ))}
      <group ref={tail} position={[0.1, 0.12, -0.16]} userData={{ dynamic: true }}>
        <MergeStatic>
          <Part color={orange} scale={[0.1, 0.1, 0.22]} position={[0.05, 0.05, -0.16]} rotation={[0.6, 0.5, 0]} />
          <Part color="#ffffff" scale={0.075} position={[0.12, 0.17, -0.33]} outline={0.015} />
        </MergeStatic>
      </group>
      <group position={[0, 0.44, 0.06]}>
        <Part color={orange} scale={[0.16, 0.14, 0.15]} />
        <Part geo="cone" color="#ffffff" scale={[0.07, 0.1, 0.07]} position={[0, -0.04, 0.16]} rotation={[Math.PI / 2, 0, 0]} outline={0.012} />
        <Part color="#1b1430" scale={0.022} position={[0, -0.04, 0.26]} outline={0} />
        <Part geo="cone" color={orange} scale={[0.06, 0.1, 0.04]} position={[-0.09, 0.15, 0]} rotation={[0, 0, 0.25]} outline={0.012} />
        <Part geo="cone" color={orange} scale={[0.06, 0.1, 0.04]} position={[0.09, 0.15, 0]} rotation={[0, 0, -0.25]} outline={0.012} />
        <Eyes x={0.065} y={0.03} z={0.125} s={0.9} />
      </group>
    </>
  );
}

const REACT_MS = 1600;

export function Pet({ kind, reaction, seed = 0 }: { kind: PetId; reaction?: Reaction; seed?: number }) {
  const g = useRef<THREE.Group>(null!);
  const wingL = useRef<THREE.Group>(null);
  const wingR = useRef<THREE.Group>(null);
  const tail = useRef<THREE.Group>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime + seed;
    const now = performance.now();
    const r = reaction && now - reaction.at < REACT_MS ? reaction : undefined;
    const k = r ? (now - r.at) / REACT_MS : 1;
    let y = 0;
    let x = 0;
    if (kind === 'phoenix') y = Math.sin(t * 2.4) * 0.06;
    else if (kind === 'turtle') y = 0;
    else y = Math.abs(Math.sin(t * 1.6)) * 0.01;
    if (r?.kind === 'win' || r?.kind === 'cheer') y += Math.abs(Math.sin(k * Math.PI * 3)) * 0.2 * (1 - k);
    if (r?.kind === 'hit') x = Math.sin(now * 0.06) * 0.04 * (1 - k);
    g.current.position.set(x, y, 0);
    g.current.rotation.y = Math.sin(t * 0.5) * 0.25;
    if (wingL.current && wingR.current) {
      const flap = Math.sin(t * 10) * 0.55;
      wingL.current.rotation.z = flap;
      wingR.current.rotation.z = -flap;
    }
    if (tail.current) tail.current.rotation.y = Math.sin(t * 4) * 0.35;
  });

  return (
    <group ref={g}>
      <MergeStatic key={kind}>
        {kind === 'bulldog' && <Bulldog />}
        {kind === 'phoenix' && <Phoenix wingL={wingL} wingR={wingR} />}
        {kind === 'turtle' && <Turtle />}
        {kind === 'fox' && <Fox tail={tail} />}
      </MergeStatic>
    </group>
  );
}

const bubbleMat = new THREE.MeshBasicMaterial({ color: '#b39dff', transparent: true, opacity: 0.16, depthWrite: false });
const bubbleWire = new THREE.MeshBasicMaterial({ color: '#d6c8ff', transparent: true, opacity: 0.45, wireframe: true, depthWrite: false });
const bubbleGeo = new THREE.IcosahedronGeometry(1, 1);

export function ShieldBubble() {
  const g = useRef<THREE.Group>(null!);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    g.current.rotation.y = t * 0.4;
    const s = 1 + Math.sin(t * 3) * 0.02;
    g.current.scale.set(s, s, s);
  });
  return (
    <group ref={g} position={[0, 1.0, 0]}>
      <mesh geometry={GEO.sphere} material={bubbleMat} scale={[0.72, 0.82, 0.72]} />
      <mesh geometry={bubbleGeo} material={bubbleWire} scale={[0.74, 0.84, 0.74]} />
    </group>
  );
}
