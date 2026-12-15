/**
 * Toy-style characters built from primitives (placeholders for custom art).
 * Each character shares one rig: bobbing body, a head that looks around,
 * blinking eyes, eyebrows and mouth for expressions, and two arms.
 * Swap any of them for a GLTF model later without touching game logic.
 */

import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import type { CharacterId } from '../../config/balance';
import type { Reaction } from '../../state/store';
import { GEO, toon } from '../materials';
import { MergeStatic } from '../MergeStatic';
import { Part } from '../Part';

export type Mood = 'idle' | 'thinking' | 'folded';
type Brow = 'neutral' | 'angry' | 'sad' | 'happy' | 'shock' | 'think';

interface Spec {
  headY: number;
  eye: { x: number; y: number; z: number; s: number; glow?: string };
  browColor: string;
  mouth: { y: number; z: number };
  shoulder: [number, number, number];
  armRest: number;
  defaultBrow?: Brow;
  body: ReactNode;
  head: ReactNode;
  arm: (side: 1 | -1) => ReactNode;
}

const SKIN = '#f6c9a0';
const SKIN_SHADE = '#eab48a';

function Flicker({ children, amount = 0.06 }: { children: ReactNode; amount?: number }) {
  const g = useRef<THREE.Group>(null!);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    g.current.scale.set(1 + Math.sin(t * 9.1) * amount * 0.5, 1 + Math.sin(t * 7.3) * amount, 1 + Math.cos(t * 8.2) * amount * 0.5);
  });
  return (
    <group ref={g} userData={{ dynamic: true }}>
      <MergeStatic>{children}</MergeStatic>
    </group>
  );
}

function Spin({ children, speed = 1.5 }: { children: ReactNode; speed?: number }) {
  const g = useRef<THREE.Group>(null!);
  useFrame((_, dt) => {
    g.current.rotation.y += dt * speed;
  });
  return (
    <group ref={g} userData={{ dynamic: true }}>
      <MergeStatic>{children}</MergeStatic>
    </group>
  );
}

function Staff() {
  return (
    <group position={[0, -0.36, 0]} rotation={[1.05, 0, 0]}>
      <Part geo="cylinder" color="#8b5a2b" scale={[0.028, 0.6, 0.028]} position={[0, 0.25, 0]} outline={0.015} />
      <Flicker amount={0.08}>
        <Part geo="octa" color="#9fe6ff" emissive="#4fd1ff" emissiveIntensity={0.6} scale={[0.09, 0.15, 0.09]} position={[0, 0.92, 0]} outline={0.02} />
      </Flicker>
    </group>
  );
}

const SPECS: Record<CharacterId, Spec> = {
  knight: {
    headY: 1.34,
    eye: { x: 0.13, y: 0.03, z: 0.31, s: 1 },
    browColor: '#5a3416',
    mouth: { y: -0.16, z: 0.33 },
    shoulder: [0.34, 0.98, 0.02],
    armRest: -1.0,
    body: (
      <>
        <Part color="#3f6fd8" scale={[0.36, 0.42, 0.3]} position={[0, 0.62, 0]} />
        <Part color="#d8342c" geo="torus" scale={[0.27, 0.27, 0.42]} rotation={[Math.PI / 2, 0, 0]} position={[0, 0.98, 0]} outline={0.02} />
        <Part color="#c62a23" scale={[0.08, 0.17, 0.05]} position={[0.13, 0.83, 0.27]} rotation={[0.25, 0, -0.25]} outline={0.02} />
        <Part color="#f2b632" geo="hemi" scale={[0.18, 0.15, 0.18]} position={[-0.31, 0.99, 0]} rotation={[0, 0, 0.55]} outline={0.02} />
      </>
    ),
    head: (
      <>
        <Part color={SKIN} scale={0.36} />
        <Part color="#7a4a24" geo="hemi" scale={[0.39, 0.32, 0.39]} position={[0, 0.05, -0.04]} rotation={[-0.3, 0, 0]} />
        <Part color="#7a4a24" scale={[0.13, 0.1, 0.11]} position={[0.08, 0.31, 0.19]} rotation={[0.5, 0, -0.35]} outline={0.02} />
        <Part color="#7a4a24" scale={[0.1, 0.08, 0.09]} position={[-0.12, 0.29, 0.21]} rotation={[0.6, 0, 0.35]} outline={0.02} />
        <Part color={SKIN} scale={[0.07, 0.09, 0.05]} position={[0.36, -0.02, 0]} outline={0.02} />
        <Part color={SKIN} scale={[0.07, 0.09, 0.05]} position={[-0.36, -0.02, 0]} outline={0.02} />
        <Part color={SKIN_SHADE} scale={0.05} position={[0, -0.06, 0.36]} outline={0} />
      </>
    ),
    arm: () => (
      <>
        <Part color="#3f6fd8" scale={[0.1, 0.19, 0.1]} position={[0, -0.16, 0]} outline={0.02} />
        <Part color={SKIN} scale={0.085} position={[0, -0.36, 0]} outline={0.02} />
      </>
    ),
  },
  archer: {
    headY: 1.33,
    eye: { x: 0.11, y: 0.0, z: 0.33, s: 0.9 },
    browColor: '#3b2410',
    mouth: { y: -0.15, z: 0.355 },
    shoulder: [0.33, 0.98, 0.02],
    armRest: -1.0,
    body: (
      <>
        <Part color="#8a5a2b" scale={[0.35, 0.42, 0.3]} position={[0, 0.62, 0]} />
        <Part color="#3c9a4a" scale={[0.37, 0.42, 0.24]} position={[0, 0.68, -0.12]} />
        <Part color="#5b3a1a" geo="cylinder" scale={[0.09, 0.26, 0.09]} position={[0.2, 0.98, -0.28]} rotation={[0.3, 0, -0.5]} outline={0.02} />
        <Part color="#ffffff" geo="cone" scale={[0.045, 0.07, 0.045]} position={[0.34, 1.21, -0.36]} rotation={[0.3, 0, -0.5]} outline={0.015} />
        <Part color="#d8342c" geo="cone" scale={[0.045, 0.07, 0.045]} position={[0.27, 1.24, -0.33]} rotation={[0.3, 0, -0.5]} outline={0.015} />
        <Part color="#2f7d3b" geo="torus" scale={[0.25, 0.25, 0.36]} rotation={[Math.PI / 2, 0, 0]} position={[0, 0.98, 0]} outline={0.02} />
      </>
    ),
    head: (
      <>
        <Part color="#3c9a4a" scale={[0.41, 0.42, 0.4]} position={[0, 0.03, -0.04]} />
        <Part color={SKIN} scale={[0.31, 0.31, 0.2]} position={[0, -0.03, 0.17]} outline={0.015} />
        <Part color="#3c9a4a" geo="cone" scale={[0.14, 0.24, 0.14]} position={[0, 0.3, -0.32]} rotation={[-1.15, 0, 0]} outline={0.025} />
        <Part color="#2f7d3b" scale={[0.36, 0.08, 0.15]} position={[0, 0.26, 0.22]} rotation={[0.35, 0, 0]} outline={0.02} />
        <Part color={SKIN_SHADE} scale={0.045} position={[0, -0.07, 0.37]} outline={0} />
      </>
    ),
    arm: () => (
      <>
        <Part color="#8a5a2b" scale={[0.1, 0.19, 0.1]} position={[0, -0.16, 0]} outline={0.02} />
        <Part color="#5b3a1a" scale={0.088} position={[0, -0.36, 0]} outline={0.02} />
      </>
    ),
  },
  iceMage: {
    headY: 1.3,
    eye: { x: 0.11, y: 0.03, z: 0.29, s: 0.85 },
    browColor: '#f4f8ff',
    mouth: { y: -0.22, z: 0.27 },
    shoulder: [0.3, 0.95, 0.04],
    armRest: -1.05,
    body: (
      <>
        <Part geo="cone" color="#4aa3e8" scale={[0.46, 0.52, 0.42]} position={[0, 0.55, 0]} />
        <Part color="#f4f8ff" geo="cone" scale={[0.2, 0.3, 0.12]} position={[0, 0.93, 0.21]} rotation={[Math.PI - 0.15, 0, 0]} outline={0.02} />
      </>
    ),
    head: (
      <>
        <Part color={SKIN} scale={0.33} />
        <Part color="#2f6fd0" geo="cylinder" scale={[0.47, 0.03, 0.47]} position={[0, 0.2, 0]} outline={0.02} />
        <Part color="#2f6fd0" geo="cone" scale={[0.32, 0.4, 0.32]} position={[0.05, 0.58, -0.03]} rotation={[-0.15, 0, -0.2]} />
        <Part color="#ffe066" emissive="#ffcc00" emissiveIntensity={0.5} geo="octa" scale={0.075} position={[0.04, 0.48, 0.27]} outline={0.015} />
        <Part color="#f4f8ff" scale={[0.15, 0.07, 0.07]} position={[0, -0.13, 0.27]} outline={0.015} />
        <Part color={SKIN_SHADE} scale={0.045} position={[0, -0.05, 0.33]} outline={0} />
      </>
    ),
    arm: (side) => (
      <>
        <Part geo="cone" color="#4aa3e8" scale={[0.13, 0.2, 0.13]} position={[0, -0.17, 0]} rotation={[Math.PI, 0, 0]} outline={0.02} />
        <Part color={SKIN} scale={0.08} position={[0, -0.36, 0]} outline={0.02} />
        {side === 1 && <Staff />}
      </>
    ),
  },
  fireSpirit: {
    headY: 1.28,
    eye: { x: 0.13, y: 0.0, z: 0.3, s: 1.05 },
    browColor: '#7a1d00',
    mouth: { y: -0.15, z: 0.32 },
    shoulder: [0.36, 0.86, 0.04],
    armRest: -1.1,
    defaultBrow: 'angry',
    body: (
      <>
        <Part color="#ff6b2c" emissive="#ff3d00" emissiveIntensity={0.25} scale={[0.4, 0.5, 0.36]} position={[0, 0.72, 0]} />
        <Part color="#ffb02e" emissive="#ff8a00" emissiveIntensity={0.3} scale={[0.22, 0.3, 0.1]} position={[0, 0.7, 0.29]} outline={0.015} />
      </>
    ),
    head: (
      <Flicker>
        <Part color="#ff6b2c" emissive="#ff3d00" emissiveIntensity={0.25} scale={[0.4, 0.38, 0.36]} />
        <Part geo="cone" color="#ff6b2c" emissive="#ff3d00" emissiveIntensity={0.3} scale={[0.17, 0.3, 0.17]} position={[0, 0.44, -0.04]} />
        <Part geo="cone" color="#ff8a2b" emissive="#ff5500" emissiveIntensity={0.3} scale={[0.12, 0.22, 0.12]} position={[0.22, 0.34, -0.02]} rotation={[0, 0, -0.5]} />
        <Part geo="cone" color="#ff8a2b" emissive="#ff5500" emissiveIntensity={0.3} scale={[0.12, 0.2, 0.12]} position={[-0.22, 0.32, -0.02]} rotation={[0, 0, 0.5]} />
        <Part geo="cone" color="#ffe14d" emissive="#ffc400" emissiveIntensity={0.5} scale={[0.08, 0.16, 0.08]} position={[0, 0.4, 0.06]} outline={0.015} />
      </Flicker>
    ),
    arm: () => (
      <>
        <Part color="#ff6b2c" emissive="#ff3d00" emissiveIntensity={0.25} scale={[0.1, 0.18, 0.1]} position={[0, -0.15, 0]} outline={0.02} />
        <Part color="#ffb02e" emissive="#ff8a00" emissiveIntensity={0.3} scale={0.085} position={[0, -0.33, 0]} outline={0.02} />
      </>
    ),
  },
  windSpirit: {
    headY: 1.3,
    eye: { x: 0.13, y: 0.0, z: 0.31, s: 1 },
    browColor: '#1d4e89',
    mouth: { y: -0.15, z: 0.33 },
    shoulder: [0.36, 0.9, 0.02],
    armRest: -1.1,
    defaultBrow: 'angry',
    body: (
      <Spin speed={1.8}>
        <Part geo="torus" color="#8fd8ff" scale={[0.2, 0.2, 0.3]} rotation={[Math.PI / 2, 0, 0]} position={[0, 0.34, 0]} outline={0.02} />
        <Part geo="torus" color="#5cc8ff" scale={[0.29, 0.29, 0.38]} rotation={[Math.PI / 2, 0, 0.4]} position={[0.02, 0.56, 0]} outline={0.02} />
        <Part geo="torus" color="#8fd8ff" scale={[0.36, 0.36, 0.44]} rotation={[Math.PI / 2, 0, 0.9]} position={[-0.02, 0.8, 0]} outline={0.02} />
        <Part color="#5cc8ff" scale={[0.27, 0.44, 0.27]} position={[0, 0.66, 0]} />
      </Spin>
    ),
    head: (
      <>
        <Part color="#8fd8ff" scale={[0.38, 0.36, 0.36]} />
        <Part geo="torus" color="#eaf8ff" scale={[0.12, 0.12, 0.2]} position={[0.02, 0.2, 0.27]} rotation={[0.5, 0, 0]} outline={0.015} />
        <Part color="#eaf8ff" scale={[0.15, 0.1, 0.12]} position={[-0.21, 0.28, 0.04]} outline={0.02} />
        <Part color="#eaf8ff" scale={[0.12, 0.08, 0.1]} position={[0.23, 0.26, -0.02]} outline={0.02} />
      </>
    ),
    arm: () => (
      <>
        <Part color="#8fd8ff" scale={[0.1, 0.16, 0.1]} position={[0, -0.15, 0]} outline={0.02} />
        <Part color="#eaf8ff" scale={0.09} position={[0, -0.32, 0]} outline={0.02} />
      </>
    ),
  },
  rockGolem: {
    headY: 1.32,
    eye: { x: 0.12, y: 0.02, z: 0.29, s: 0.85, glow: '#ffd24a' },
    browColor: '#5c544b',
    mouth: { y: -0.15, z: 0.3 },
    shoulder: [0.4, 0.96, 0.02],
    armRest: -0.95,
    body: (
      <>
        <Part geo="dodeca" color="#8a7f73" scale={[0.46, 0.48, 0.4]} position={[0, 0.66, 0]} />
        <Part geo="ico" color="#a09486" scale={0.12} position={[0.2, 0.86, 0.27]} outline={0.02} />
        <Part geo="ico" color="#766b60" scale={0.09} position={[-0.22, 0.58, 0.3]} outline={0.02} />
      </>
    ),
    head: (
      <>
        <Part geo="dodeca" color="#a09486" scale={[0.36, 0.33, 0.34]} />
        <Part geo="hemi" color="#5fa84a" scale={[0.33, 0.15, 0.31]} position={[0, 0.21, -0.02]} outline={0.02} />
        <Part color="#e0566b" scale={0.045} position={[0.13, 0.34, 0.08]} outline={0.012} />
        <Part color="#ffe066" scale={0.02} position={[0.13, 0.385, 0.08]} outline={0} />
      </>
    ),
    arm: () => (
      <>
        <Part geo="ico" color="#8a7f73" scale={[0.13, 0.19, 0.13]} position={[0, -0.15, 0]} outline={0.02} />
        <Part geo="dodeca" color="#a09486" scale={0.12} position={[0, -0.35, 0]} outline={0.02} />
      </>
    ),
  },
};

const REACTION_MS: Record<string, number> = { win: 2400, lose: 2200, hit: 900, allin: 1500, cheer: 1100, blocked: 1100 };

const BROWS: Record<Brow, { rot: number; y: number }> = {
  neutral: { rot: 0, y: 0 },
  angry: { rot: -0.38, y: -0.01 },
  sad: { rot: 0.32, y: 0.01 },
  happy: { rot: 0.08, y: 0.03 },
  shock: { rot: 0.12, y: 0.05 },
  think: { rot: -0.15, y: 0.02 },
};

const browMat = new Map<string, THREE.MeshToonMaterial>();
function getBrowMat(c: string) {
  let m = browMat.get(c);
  if (!m) {
    m = toon(c);
    browMat.set(c, m);
  }
  return m;
}

const eyeWhite = toon('#ffffff');
const pupilMat = toon('#1b1430');
const glintMat = toon('#fffffe');
const mouthMat = new THREE.MeshBasicMaterial({ color: '#4a1420' });

export interface CharacterProps {
  kind: CharacterId;
  mood: Mood;
  reaction?: Reaction;
  /** World-space point to glance at (usually whoever is acting). */
  focus?: THREE.Vector3 | null;
  seed?: number;
  /** Menu pose: faces the camera and waves now and then. */
  showcase?: boolean;
}

const damp = THREE.MathUtils.damp;

export function Character({ kind, mood, reaction, focus, seed = 0, showcase = false }: CharacterProps) {
  const spec = SPECS[kind];
  const root = useRef<THREE.Group>(null!);
  const bob = useRef<THREE.Group>(null!);
  const head = useRef<THREE.Group>(null!);
  const eyes = useRef<THREE.Group>(null!);
  const browL = useRef<THREE.Mesh>(null!);
  const browR = useRef<THREE.Mesh>(null!);
  const mouth = useRef<THREE.Mesh>(null!);
  const armL = useRef<THREE.Group>(null!);
  const armR = useRef<THREE.Group>(null!);
  const blink = useRef({ next: 1.5 + (seed % 3), until: 0 });
  const tmp = useMemo(() => new THREE.Vector3(), []);
  const browMaterial = getBrowMat(spec.browColor);
  const eyeGlow = spec.eye.glow ? toon(spec.eye.glow, spec.eye.glow, 0.8) : null;

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.1);
    const t = state.clock.elapsedTime + seed * 1.7;
    const now = performance.now();
    const r = reaction && now - reaction.at < (REACTION_MS[reaction.kind] ?? 1000) ? reaction : undefined;
    const k = r ? (now - r.at) / (REACTION_MS[r.kind] ?? 1000) : 0;

    let y = Math.sin(t * 2.1) * 0.015;
    let yaw = Math.sin(t * 0.37) * 0.18;
    let pitch = 0;
    let roll = 0;
    let aLX = spec.armRest;
    let aRX = spec.armRest;
    let aLZ = 0.18;
    let aRZ = -0.18;
    let brow: Brow = spec.defaultBrow ?? 'neutral';
    let open = 0;
    let wide = 1;
    let shake = 0;
    let squash = 1;

    if (focus && root.current) {
      tmp.copy(focus);
      root.current.worldToLocal(tmp);
      yaw = THREE.MathUtils.clamp(Math.atan2(tmp.x, tmp.z), -0.75, 0.75) * 0.8 + yaw * 0.4;
    }

    if (mood === 'thinking') {
      roll = Math.sin(t * 1.3) * 0.1 + 0.12;
      aRX = -2.35;
      aRZ = 0.55;
      brow = 'think';
    } else if (mood === 'folded') {
      y -= 0.05;
      pitch = 0.3;
      aLX = aRX = -0.55;
      aLZ = 0.45;
      aRZ = -0.45;
      brow = 'sad';
    }

    if (showcase && !r) {
      const waving = Math.sin(t * 0.55) > 0.35;
      aRX = waving ? -2.7 : spec.armRest;
      aRZ = waving ? -0.55 + Math.sin(t * 9) * 0.35 : -0.18;
      brow = 'happy';
      open = waving ? 0.5 : 0.15;
      wide = 1.3;
      yaw = Math.sin(t * 0.4) * 0.2;
    }

    if (r) {
      switch (r.kind) {
        case 'win': {
          const e = 1 - k;
          y += Math.abs(Math.sin(k * Math.PI * 4)) * 0.3 * e;
          aLX = aRX = -2.9;
          aLZ = 0.5;
          aRZ = -0.5;
          brow = 'happy';
          open = 1;
          wide = 1.4;
          pitch = -0.2;
          break;
        }
        case 'lose':
          pitch = 0.38;
          yaw = Math.sin(t * 7) * 0.28 * (1 - k);
          brow = 'sad';
          aLX = aRX = -0.5;
          break;
        case 'hit':
          shake = Math.sin(now * 0.07) * 0.07 * (1 - k);
          squash = 1 - 0.14 * Math.sin(k * Math.PI);
          brow = 'shock';
          open = 0.9;
          wide = 0.8;
          break;
        case 'blocked':
          brow = 'happy';
          aLX = -1.9;
          aLZ = 0.9;
          open = 0.4;
          break;
        case 'allin': {
          const pump = Math.abs(Math.sin(k * Math.PI * 3));
          aRX = -2.5 - pump * 0.35;
          aLX = -2.5 - pump * 0.35;
          brow = 'angry';
          y += pump * 0.1 * (1 - k);
          open = 0.6;
          break;
        }
        case 'cheer':
          aRX = -2.3 + Math.sin(k * Math.PI * 2) * 0.35;
          aRZ = -0.3;
          brow = 'happy';
          open = 0.5;
          break;
      }
    }

    const b = bob.current;
    b.position.y = damp(b.position.y, y, 14, dt);
    b.position.x = shake;
    b.scale.y = damp(b.scale.y, squash, 12, dt);
    const h = head.current;
    h.rotation.y = damp(h.rotation.y, yaw, 5, dt);
    h.rotation.x = damp(h.rotation.x, pitch, 6, dt);
    h.rotation.z = damp(h.rotation.z, roll, 6, dt);
    armL.current.rotation.x = damp(armL.current.rotation.x, aLX, 9, dt);
    armR.current.rotation.x = damp(armR.current.rotation.x, aRX, 9, dt);
    armL.current.rotation.z = damp(armL.current.rotation.z, aLZ, 9, dt);
    armR.current.rotation.z = damp(armR.current.rotation.z, aRZ, 9, dt);

    // Blink every few seconds.
    if (t > blink.current.next) {
      blink.current.until = t + 0.12;
      blink.current.next = t + 2 + ((seed * 7 + t * 13) % 3);
    }
    const lid = t < blink.current.until ? 0.1 : mood === 'folded' ? 0.55 : 1;
    eyes.current.scale.y = damp(eyes.current.scale.y, lid, 30, dt);

    const bw = BROWS[brow];
    browL.current.rotation.z = damp(browL.current.rotation.z, bw.rot, 12, dt);
    browR.current.rotation.z = damp(browR.current.rotation.z, -bw.rot, 12, dt);
    const by = spec.eye.y + 0.12 * spec.eye.s + bw.y;
    browL.current.position.y = damp(browL.current.position.y, by, 12, dt);
    browR.current.position.y = damp(browR.current.position.y, by, 12, dt);
    mouth.current.scale.x = damp(mouth.current.scale.x, 0.055 * wide, 10, dt);
    mouth.current.scale.y = damp(mouth.current.scale.y, 0.016 + 0.035 * open, 10, dt);
  });

  const { eye } = spec;
  const [sx, sy, sz] = spec.shoulder;

  return (
    <group ref={root}>
      <group ref={bob}>
        <MergeStatic>{spec.body}</MergeStatic>
        <group ref={head} position={[0, spec.headY, 0]}>
          <MergeStatic>{spec.head}</MergeStatic>
          <group ref={eyes} position={[0, eye.y, 0]}>
            <MergeStatic>
            {[-1, 1].map((side) => (
              <group key={side} position={[side * eye.x, 0, eye.z]} scale={eye.s}>
                <mesh geometry={GEO.sphere} material={eyeGlow ?? eyeWhite} scale={[0.075, 0.095, 0.045]} />
                {!eyeGlow && (
                  <>
                    <mesh geometry={GEO.sphereLo} material={pupilMat} scale={0.045} position={[0, -0.005, 0.03]} />
                    <mesh geometry={GEO.sphereLo} material={glintMat} scale={0.015} position={[0.015, 0.02, 0.07]} />
                  </>
                )}
              </group>
            ))}
            </MergeStatic>
          </group>
          <mesh ref={browL} geometry={GEO.box} material={browMaterial} scale={[0.065 * eye.s, 0.018, 0.02]} position={[-eye.x, eye.y + 0.12, eye.z + 0.02]} />
          <mesh ref={browR} geometry={GEO.box} material={browMaterial} scale={[0.065 * eye.s, 0.018, 0.02]} position={[eye.x, eye.y + 0.12, eye.z + 0.02]} />
          <mesh ref={mouth} geometry={GEO.sphereLo} material={mouthMat} scale={[0.055, 0.016, 0.02]} position={[0, spec.mouth.y, spec.mouth.z]} />
        </group>
        <group ref={armL} position={[-sx, sy, sz]} rotation={[spec.armRest, 0, 0.18]}>
          <MergeStatic>{spec.arm(-1)}</MergeStatic>
        </group>
        <group ref={armR} position={[sx, sy, sz]} rotation={[spec.armRest, 0, -0.18]}>
          <MergeStatic>{spec.arm(1)}</MergeStatic>
        </group>
      </group>
    </group>
  );
}
