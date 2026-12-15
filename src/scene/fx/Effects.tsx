/**
 * Every power-up gets a clear animation: Fire burns the river, Earthquake throws
 * the flop back to the deck, Tide splashes the target, Gust swirls, Shield and
 * blocks flash, Swap Hands throws cards across the table, X-Ray beams, Lucky
 * Streak sparkles, and winners get a shower of coins.
 */

import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useGame, type Fx } from '../../state/store';
import { backTexture, cardTexture } from '../cardTextures';
import { boardSlot, CARD_H, CARD_W, DECK_POS, HOLE_R, onCircle, POT_POS, SEAT_R, seatAngle, TABLE_Y } from '../layout';
import { GEO } from '../materials';

type V3 = [number, number, number];
const vec = (a: V3) => new THREE.Vector3(...a);

export const FX_DURATION: Record<string, number> = {
  fire: 1500,
  earthquake: 1300,
  tide: 1300,
  gust: 1100,
  shield: 900,
  blocked: 1000,
  swapHands: 1300,
  mulliganCurse: 1400,
  xray: 1300,
  luckyStreak: 1500,
  win: 1500,
  bigWin: 2300,
};

const headOf = (seat: number, n: number): V3 => onCircle(seatAngle(seat, n), SEAT_R, 1.35);
const spotOf = (seat: number, n: number): V3 => onCircle(seatAngle(seat, n), HOLE_R, TABLE_Y + 0.08);

interface P {
  p: THREE.Vector3;
  v: THREE.Vector3;
  g?: number;
  s: number;
  color: string;
  geo?: keyof typeof GEO;
  delay?: number;
  life: number;
  spin?: number;
  grow?: number;
  /** Per-axis multiplier on the size (coins are flat cylinders). */
  shape?: [number, number, number];
}

function Particles({ start, make, count }: { start: number; count: number; make: (i: number, r: () => number) => P }) {
  const items = useMemo(() => Array.from({ length: count }, (_, i) => make(i, Math.random)), []);
  const mats = useMemo(() => items.map((it) => new THREE.MeshBasicMaterial({ color: it.color, transparent: true, depthWrite: false })), [items]);
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  useEffect(() => () => mats.forEach((m) => m.dispose()), [mats]);
  useFrame(() => {
    const t = (performance.now() - start) / 1000;
    items.forEach((it, i) => {
      const m = refs.current[i];
      if (!m) return;
      const lt = t - (it.delay ?? 0);
      if (lt < 0 || lt > it.life) {
        m.visible = false;
        return;
      }
      m.visible = true;
      const k = lt / it.life;
      m.position.set(it.p.x + it.v.x * lt, it.p.y + it.v.y * lt - 0.5 * (it.g ?? 0) * lt * lt, it.p.z + it.v.z * lt);
      const s = it.s * (1 + (it.grow ?? 0) * k) * (k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1);
      const sh = it.shape ?? [1, 1, 1];
      const ss = Math.max(0.0001, s);
      m.scale.set(ss * sh[0], ss * sh[1], ss * sh[2]);
      mats[i].opacity = 1 - k * k * 0.8;
      if (it.spin) m.rotation.set(lt * it.spin, lt * it.spin * 0.7, lt * it.spin * 0.3);
    });
  });
  return (
    <>
      {items.map((it, i) => (
        <mesh key={i} ref={(el) => void (refs.current[i] = el)} geometry={GEO[it.geo ?? 'sphereLo']} material={mats[i]} visible={false} />
      ))}
    </>
  );
}

const cardGeo = new THREE.PlaneGeometry(CARD_W, CARD_H);
const ringGeo = new THREE.TorusGeometry(1, 0.06, 8, 48);

function FlyingCard({ card, from, to, start, dur, arc = 0.8, burn = false, delay = 0, spin = 0 }: {
  card: number | null;
  from: V3;
  to: V3;
  start: number;
  dur: number;
  arc?: number;
  burn?: boolean;
  delay?: number;
  spin?: number;
}) {
  const g = useRef<THREE.Group>(null!);
  const mat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: card === null ? backTexture() : cardTexture(card),
        transparent: true,
        side: THREE.DoubleSide,
        color: burn ? '#ffb07a' : '#ffffff',
        depthWrite: false,
      }),
    [card, burn],
  );
  useEffect(() => () => mat.dispose(), [mat]);
  const a = useMemo(() => vec(from), [from]);
  const b = useMemo(() => vec(to), [to]);
  useFrame(() => {
    const k = (performance.now() - start - delay) / dur;
    const grp = g.current;
    if (k < 0 || k > 1) {
      grp.visible = false;
      return;
    }
    grp.visible = true;
    const e = 1 - Math.pow(1 - k, 2);
    grp.position.lerpVectors(a, b, e);
    grp.position.y += Math.sin(k * Math.PI) * arc;
    grp.rotation.set(-Math.PI / 2 + k * spin, k * spin * 0.5, 0);
    if (burn) {
      const s = 1 - k * 0.85;
      grp.scale.setScalar(s);
      mat.color.setRGB(1, 0.75 - k * 0.5, 0.45 - k * 0.4);
    }
    mat.opacity = k > 0.75 ? 1 - (k - 0.75) / 0.25 : 1;
  });
  return (
    <group ref={g} visible={false}>
      <mesh geometry={cardGeo} material={mat} />
    </group>
  );
}

function Ring({ at, color, start, dur, from = 0.2, to = 1.4, thick = 0.08, y = 0, delay = 0, tilt = 0 }: {
  at: V3;
  color: string;
  start: number;
  dur: number;
  from?: number;
  to?: number;
  thick?: number;
  y?: number;
  delay?: number;
  tilt?: number;
}) {
  const m = useRef<THREE.Mesh>(null!);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false }), [color]);
  useEffect(() => () => mat.dispose(), [mat]);
  useFrame(() => {
    const k = (performance.now() - start - delay) / dur;
    if (k < 0 || k > 1) {
      m.current.visible = false;
      return;
    }
    m.current.visible = true;
    const r = from + (to - from) * (1 - Math.pow(1 - k, 2));
    m.current.scale.set(r, r, 1 + thick * 4);
    mat.opacity = 1 - k;
  });
  return <mesh ref={m} geometry={ringGeo} material={mat} position={[at[0], at[1] + y, at[2]]} rotation={[Math.PI / 2 + tilt, 0, 0]} visible={false} />;
}

function Beam({ from, to, color, start, dur }: { from: V3; to: V3; color: string; start: number; dur: number }) {
  const m = useRef<THREE.Mesh>(null!);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false }), [color]);
  useEffect(() => () => mat.dispose(), [mat]);
  const { mid, len, quat } = useMemo(() => {
    const a = vec(from);
    const b = vec(to);
    const dir = b.clone().sub(a);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    return { mid: a.clone().add(b).multiplyScalar(0.5), len: dir.length(), quat: q };
  }, [from, to]);
  useFrame(() => {
    const k = (performance.now() - start) / dur;
    if (k < 0 || k > 1) {
      m.current.visible = false;
      return;
    }
    m.current.visible = true;
    const grow = Math.min(1, k * 4);
    const w = 0.05 + Math.sin(k * Math.PI * 6) * 0.015;
    m.current.scale.set(w, (len / 2) * grow, w);
    mat.opacity = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 0.9;
  });
  return <mesh ref={m} geometry={GEO.cylinder} material={mat} position={mid} quaternion={quat} visible={false} />;
}

function Effect({ f, n }: { f: Fx; n: number }) {
  const start = f.at;
  const dur = FX_DURATION[f.kind] ?? 1200;
  const user = headOf(f.seat, n);
  const userSpot = spotOf(f.seat, n);
  const tgt = f.target !== undefined ? headOf(f.target, n) : user;
  const tgtSpot = f.target !== undefined ? spotOf(f.target, n) : userSpot;

  switch (f.kind) {
    case 'fire': {
      const slot = boardSlot(4);
      return (
        <>
          {f.cards?.[0] !== undefined && <FlyingCard card={f.cards[0]} from={slot} to={[slot[0], slot[1] + 1.3, slot[2]]} start={start} dur={1100} arc={0} burn />}
          <Particles
            start={start}
            count={26}
            make={(i, r) => ({
              p: new THREE.Vector3(slot[0] + (r() - 0.5) * 0.5, slot[1] + 0.05, slot[2] + (r() - 0.5) * 0.6),
              v: new THREE.Vector3((r() - 0.5) * 0.4, 1.2 + r() * 1.3, (r() - 0.5) * 0.4),
              s: 0.06 + r() * 0.07,
              color: ['#ff5a1f', '#ffc93c', '#ff8a1f', '#ff3b1a'][i % 4],
              geo: i % 3 === 0 ? 'cone' : 'sphereLo',
              life: 0.7 + r() * 0.5,
              delay: r() * 0.35,
              grow: -0.4,
            })}
          />
          <Ring at={slot} color="#ff8a1f" start={start} dur={700} from={0.2} to={0.9} thick={0.05} y={0.02} />
        </>
      );
    }
    case 'earthquake':
      return (
        <>
          {(f.cards ?? []).map((c, i) => (
            <FlyingCard key={c} card={c} from={boardSlot(i)} to={DECK_POS} start={start} dur={700} arc={0.9} delay={i * 60} spin={6} />
          ))}
          <Particles
            start={start}
            count={22}
            make={(i, r) => {
              const slot = boardSlot(i % 3);
              return {
                p: new THREE.Vector3(slot[0] + (r() - 0.5) * 0.5, slot[1] + 0.05, slot[2] + (r() - 0.5) * 0.5),
                v: new THREE.Vector3((r() - 0.5) * 1.6, 0.3 + r() * 0.6, (r() - 0.5) * 1.6),
                s: 0.08 + r() * 0.08,
                color: i % 2 ? '#c8b59a' : '#a98c66',
                life: 0.9,
                grow: 1.2,
                g: 0.6,
              };
            }}
          />
        </>
      );
    case 'tide':
      return (
        <>
          <Ring at={tgtSpot} color="#5ccdf5" start={start} dur={900} from={0.2} to={1.1} delay={350} />
          <Ring at={tgtSpot} color="#1f7fe0" start={start} dur={900} from={0.1} to={0.8} delay={500} />
          <Particles
            start={start}
            count={34}
            make={(i, r) => {
              if (i < 12) {
                const k = i / 12;
                const a = vec(user);
                const b = vec(tgtSpot);
                const p = a.lerp(b, k);
                p.y += Math.sin(k * Math.PI) * 0.8;
                return { p, v: new THREE.Vector3(0, -0.2, 0), s: 0.07, color: '#5ccdf5', life: 0.45, delay: k * 0.35 };
              }
              return {
                p: new THREE.Vector3(tgtSpot[0], tgtSpot[1], tgtSpot[2]),
                v: new THREE.Vector3((r() - 0.5) * 2.2, 1.4 + r() * 1.4, (r() - 0.5) * 2.2),
                g: 6,
                s: 0.05 + r() * 0.05,
                color: r() > 0.4 ? '#5ccdf5' : '#ffffff',
                life: 0.8,
                delay: 0.35 + r() * 0.1,
              };
            }}
          />
        </>
      );
    case 'gust':
      return (
        <>
          <Ring at={user} color="#e8fff8" start={start} dur={900} from={0.3} to={1.1} thick={0.04} y={-0.5} tilt={0.2} />
          <Ring at={user} color="#7fe0c4" start={start} dur={900} from={0.2} to={0.9} thick={0.04} y={-0.2} delay={120} tilt={-0.2} />
          <Particles
            start={start}
            count={20}
            make={(i, r) => {
              const a = (i / 20) * Math.PI * 2;
              return {
                p: new THREE.Vector3(user[0] + Math.cos(a) * 0.5, user[1] - 0.6 + r() * 0.6, user[2] + Math.sin(a) * 0.5),
                v: new THREE.Vector3(-Math.sin(a) * 1.4, 0.8, Math.cos(a) * 1.4),
                s: 0.04 + r() * 0.03,
                color: i % 2 ? '#ffffff' : '#9af0d6',
                life: 0.8,
                delay: r() * 0.2,
              };
            }}
          />
        </>
      );
    case 'shield':
      return (
        <>
          <Ring at={user} color="#b39dff" start={start} dur={800} from={0.2} to={0.9} y={-0.3} />
          <Particles
            start={start}
            count={16}
            make={(_, r) => ({
              p: new THREE.Vector3(user[0] + (r() - 0.5) * 0.9, user[1] - 0.5, user[2] + (r() - 0.5) * 0.9),
              v: new THREE.Vector3(0, 0.9 + r() * 0.8, 0),
              s: 0.05,
              color: '#d6c8ff',
              geo: 'octa',
              life: 0.8,
              spin: 6,
              delay: r() * 0.2,
            })}
          />
        </>
      );
    case 'blocked':
      return (
        <>
          <Ring at={tgt} color="#b39dff" start={start} dur={700} from={0.4} to={1.3} y={-0.3} />
          <Ring at={tgt} color="#ffffff" start={start} dur={600} from={0.3} to={1.0} y={-0.1} delay={80} />
          <Particles
            start={start}
            count={18}
            make={(_, r) => ({
              p: new THREE.Vector3(tgt[0], tgt[1] - 0.3, tgt[2]),
              v: new THREE.Vector3((r() - 0.5) * 3, r() * 2, (r() - 0.5) * 3),
              g: 3,
              s: 0.05 + r() * 0.04,
              color: '#8c6cf0',
              geo: 'octa',
              life: 0.8,
              spin: 8,
            })}
          />
        </>
      );
    case 'swapHands':
      return (
        <>
          <FlyingCard card={null} from={userSpot} to={tgtSpot} start={start} dur={900} arc={1.4} spin={8} />
          <FlyingCard card={null} from={tgtSpot} to={userSpot} start={start} dur={900} arc={1.8} spin={-8} delay={80} />
          <FlyingCard card={null} from={userSpot} to={tgtSpot} start={start} dur={900} arc={1.6} spin={8} delay={140} />
          <FlyingCard card={null} from={tgtSpot} to={userSpot} start={start} dur={900} arc={1.2} spin={-8} delay={200} />
          <Ring at={userSpot} color="#ff8a1f" start={start} dur={700} />
          <Ring at={tgtSpot} color="#ff8a1f" start={start} dur={700} delay={800} />
        </>
      );
    case 'mulliganCurse':
      return (
        <>
          <Particles
            start={start}
            count={24}
            make={(_, r) => ({
              p: new THREE.Vector3(tgt[0] + (r() - 0.5) * 0.7, tgt[1] - 0.6 + r() * 0.4, tgt[2] + (r() - 0.5) * 0.7),
              v: new THREE.Vector3((r() - 0.5) * 0.3, 0.5 + r() * 0.5, (r() - 0.5) * 0.3),
              s: 0.1 + r() * 0.1,
              color: r() > 0.5 ? '#9b4dff' : '#5b21b6',
              life: 1.1,
              grow: 1.5,
              delay: r() * 0.3,
            })}
          />
          <FlyingCard card={null} from={tgtSpot} to={[tgtSpot[0] * 1.6, 2.5, tgtSpot[2] * 1.6]} start={start} dur={800} arc={0.5} spin={10} />
          <FlyingCard card={null} from={tgtSpot} to={[tgtSpot[0] * 1.2, 2.8, tgtSpot[2] * 1.9]} start={start} dur={800} arc={0.5} spin={-10} delay={80} />
        </>
      );
    case 'xray':
      return (
        <>
          <Beam from={user} to={tgt} color="#4ade80" start={start} dur={dur} />
          <Ring at={tgt} color="#22c55e" start={start} dur={700} from={0.2} to={0.8} delay={200} tilt={Math.PI / 2} />
          <Ring at={tgt} color="#86efac" start={start} dur={700} from={0.2} to={0.8} delay={450} tilt={Math.PI / 2} />
        </>
      );
    case 'luckyStreak':
      return (
        <Particles
          start={start}
          count={30}
          make={(i, r) => {
            const a = (i / 30) * Math.PI * 6;
            return {
              p: new THREE.Vector3(user[0] + Math.cos(a) * 0.55, user[1] - 0.8, user[2] + Math.sin(a) * 0.55),
              v: new THREE.Vector3(0, 1.2 + r() * 0.4, 0),
              s: 0.05 + r() * 0.04,
              color: i % 3 === 0 ? '#22c55e' : '#f5b700',
              geo: 'octa',
              life: 1.0,
              delay: (i / 30) * 0.5,
              spin: 7,
            }}
          }
        />
      );
    case 'win':
    case 'bigWin': {
      const big = f.kind === 'bigWin';
      const to = vec(headOf(f.seat, n));
      const from = vec([POT_POS[0], POT_POS[1] + 0.1, POT_POS[2]]);
      return (
        <>
          <Particles
            start={start}
            count={big ? 34 : 18}
            make={(_, r) => {
              const T = 0.75;
              const land = to.clone().add(new THREE.Vector3((r() - 0.5) * 0.8, -0.4 + r() * 0.4, (r() - 0.5) * 0.8));
              const g = 6;
              const v = land.clone().sub(from).divideScalar(T);
              v.y += 0.5 * g * T;
              return { p: from.clone(), v, g, s: 0.075, color: r() > 0.3 ? '#f5b700' : '#ffd447', geo: 'cylinder', shape: [1, 0.2, 1], life: T, delay: r() * 0.35, spin: 9 };
            }}
          />
          {big && (
            <Particles
              start={start}
              count={40}
              make={(i, r) => ({
                p: new THREE.Vector3((r() - 0.5) * 5, 4 + r() * 1.5, (r() - 0.5) * 4),
                v: new THREE.Vector3((r() - 0.5) * 0.6, -1.6 - r(), (r() - 0.5) * 0.6),
                s: 0.05,
                color: ['#ff5a1f', '#1f7fe0', '#22c55e', '#f5b700', '#e040fb'][i % 5],
                geo: 'box',
                shape: [1, 0.15, 0.6],
                life: 2.0,
                delay: r() * 0.4,
                spin: 6,
              })}
            />
          )}
        </>
      );
    }
    default:
      return null;
  }
}

export function Effects({ n }: { n: number }) {
  const fx = useGame((s) => s.fx);
  const now = performance.now();
  return (
    <group>
      {fx
        .filter((f) => now - f.at < (FX_DURATION[f.kind] ?? 1200) + 600)
        .map((f) => (
          <Effect key={f.id} f={f} n={n} />
        ))}
    </group>
  );
}
