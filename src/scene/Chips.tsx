import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { collectedPot } from '../engine/game';
import type { MatchState } from '../engine/types';
import { dealerTexture } from './cardTextures';
import { GEO, toon } from './materials';
import { BET_R, onCircle, POT_POS, seatAngle, TABLE_Y } from './layout';
import { setAnchor } from './labels';

const DENOMS: [number, string][] = [
  [5000, '#ec4899'],
  [1000, '#f5b700'],
  [500, '#8e44ad'],
  [100, '#2b2b33'],
  [25, '#2e9e4f'],
  [5, '#e53935'],
  [1, '#f1f1f1'],
];

const CHIP_R = 0.105;
const CHIP_H = 0.034;
const stripeMat = toon('#ffffff');

function columnsFor(amount: number): { color: string; count: number }[] {
  const cols: { color: string; count: number }[] = [];
  let left = amount;
  for (const [v, color] of DENOMS) {
    const n = Math.floor(left / v);
    if (n > 0) {
      cols.push({ color, count: Math.min(n, 9) });
      left -= n * v;
    }
    if (cols.length >= 4) break;
  }
  return cols;
}

function Stack({ amount }: { amount: number }) {
  const cols = useMemo(() => columnsFor(amount), [amount]);
  const offsets: [number, number][] = [
    [0, 0],
    [0.23, 0.04],
    [-0.2, 0.12],
    [0.06, 0.22],
  ];
  return (
    <group>
      {cols.map((c, ci) => (
        <group key={ci} position={[offsets[ci][0], 0, offsets[ci][1]]}>
          {Array.from({ length: c.count }, (_, i) => (
            <mesh key={i} geometry={GEO.chip} material={toon(c.color)} scale={[CHIP_R, CHIP_H / 2, CHIP_R]} position={[0, CHIP_H / 2 + i * CHIP_H * 1.02, 0]} />
          ))}
          {/* Only the top chip of each column gets its white ring (saves draw calls). */}
          <mesh geometry={GEO.chip} material={stripeMat} scale={[CHIP_R * 0.66, 0.003, CHIP_R * 0.66]} position={[0, c.count * CHIP_H * 1.02 + 0.001, 0]} />
          <mesh geometry={GEO.chip} material={toon(c.color)} scale={[CHIP_R * 0.48, 0.004, CHIP_R * 0.48]} position={[0, c.count * CHIP_H * 1.02 + 0.003, 0]} />
        </group>
      ))}
    </group>
  );
}

/** A seat's bet in front of it. When the street ends the chips slide into the pot. */
function BetStack({ seat, n, amount }: { seat: number; n: number; amount: number }) {
  const g = useRef<THREE.Group>(null!);
  const shown = useRef(amount);
  const collecting = useRef(0);
  const home = useMemo(() => new THREE.Vector3(...onCircle(seatAngle(seat, n), BET_R, TABLE_Y)), [seat, n]);
  const pot = useMemo(() => new THREE.Vector3(...POT_POS), []);
  if (amount > 0) {
    shown.current = amount;
    collecting.current = 0;
  } else if (shown.current > 0 && collecting.current === 0) {
    collecting.current = performance.now();
  }
  setAnchor(`bet-${seat}`, [home.x, home.y + 0.32, home.z]);

  useFrame((_, delta) => {
    const grp = g.current;
    const dt = Math.min(delta, 0.1);
    if (collecting.current) {
      const k = Math.min(1, (performance.now() - collecting.current) / 380);
      grp.position.lerpVectors(home, pot, k * k);
      grp.scale.setScalar(1 - k * 0.4);
      if (k >= 1) {
        shown.current = 0;
        collecting.current = 0;
        grp.visible = false;
      }
    } else {
      grp.visible = shown.current > 0;
      grp.position.copy(home);
      const s = THREE.MathUtils.damp(grp.scale.x, 1, 12, dt);
      grp.scale.setScalar(s);
    }
  });

  return (
    <group ref={g} position={home} scale={0.3}>
      {shown.current > 0 && <Stack amount={shown.current} />}
    </group>
  );
}

function Pot({ amount }: { amount: number }) {
  const g = useRef<THREE.Group>(null!);
  const last = useRef(amount);
  const bump = useRef(0);
  if (amount > last.current) bump.current = performance.now();
  last.current = amount;
  setAnchor('pot', [POT_POS[0], POT_POS[1] + 0.42, POT_POS[2]]);
  useFrame(() => {
    const k = Math.min(1, (performance.now() - bump.current) / 350);
    const s = 1 + Math.sin(k * Math.PI) * 0.15;
    g.current.scale.setScalar(s);
  });
  return (
    <group ref={g} position={POT_POS}>
      {amount > 0 && <Stack amount={amount} />}
    </group>
  );
}

function DealerButton({ seat, n }: { seat: number; n: number }) {
  const g = useRef<THREE.Group>(null!);
  const target = useMemo(() => new THREE.Vector3(...onCircle(seatAngle(seat, n) - 0.36, 1.95, TABLE_Y + 0.025)), [seat, n]);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ map: dealerTexture() }), []);
  useFrame((_, delta) => {
    g.current.position.lerp(target, 1 - Math.exp(-Math.min(delta, 0.1) * 6));
  });
  return (
    <group ref={g} position={target}>
      <mesh geometry={GEO.cylinder} material={toon('#e5e7eb')} scale={[0.15, 0.02, 0.15]} />
      <mesh rotation-x={-Math.PI / 2} position-y={0.022} material={mat}>
        <circleGeometry args={[0.13, 32]} />
      </mesh>
    </group>
  );
}

export function TableChips({ m }: { m: MatchState }) {
  const n = m.players.length;
  const pot = m.phase === 'handDone' || m.phase === 'matchOver' ? 0 : collectedPot(m);
  return (
    <group>
      {m.players.map((p) => (
        <BetStack key={p.seat} seat={p.seat} n={n} amount={p.out ? 0 : p.bet} />
      ))}
      <Pot amount={pot} />
      <DealerButton seat={m.dealer} n={n} />
    </group>
  );
}
