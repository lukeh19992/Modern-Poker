import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { isLive } from '../engine/game';
import type { MatchState } from '../engine/types';
import { HUMAN } from '../ui/text';
import { backTexture, cardTexture, useFontVersion } from './cardTextures';
import { boardSlot, CARD_H, CARD_W, DECK_POS, faceCenter, HOLE_R, onCircle, seatAngle, SMALL_CARD, TABLE_Y } from './layout';
import { setAnchor } from './labels';

const cardGeo = new THREE.PlaneGeometry(CARD_W, CARD_H);
const frameGeo = new THREE.PlaneGeometry(CARD_W * 1.1, CARD_H * 1.07);
const goldFrame = new THREE.MeshBasicMaterial({ color: '#ffd447', side: THREE.DoubleSide });
const peekFrame = new THREE.MeshBasicMaterial({ color: '#5ce1ff', side: THREE.DoubleSide });
const ease = (k: number) => 1 - Math.pow(1 - k, 3);

interface CardProps {
  card: number;
  faceUp: boolean;
  position: [number, number, number];
  yaw?: number;
  /** Stand the card up toward the camera (showdown). */
  stand?: number;
  scale?: number;
  frame?: 'gold' | 'peek' | null;
  delay?: number;
}

/** One card: two back-to-back planes so it can flip, animated in from the deck. */
function Card3D({ card, faceUp, position, yaw = 0, stand = 0, scale = 1, frame = null, delay = 0 }: CardProps) {
  const g = useRef<THREE.Group>(null!);
  const flip = useRef<THREE.Group>(null!);
  const born = useRef(performance.now() + delay);
  const fontV = useFontVersion((s) => s.v);
  const faceMat = useMemo(() => new THREE.MeshBasicMaterial({ map: cardTexture(card), transparent: true, alphaTest: 0.05 }), [card, fontV]);
  const backMat = useMemo(() => new THREE.MeshBasicMaterial({ map: backTexture(), transparent: true, alphaTest: 0.05 }), [fontV]);
  useEffect(
    () => () => {
      faceMat.dispose();
      backMat.dispose();
    },
    [faceMat, backMat],
  );
  const flipAngle = useRef(Math.PI);
  const target = useMemo(() => new THREE.Vector3(...position), [position[0], position[1], position[2]]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    const now = performance.now();
    const k = Math.min(1, Math.max(0, (now - born.current) / 420));
    const e = ease(k);
    const grp = g.current;
    if (k < 1) {
      grp.visible = now >= born.current;
      grp.position.set(
        DECK_POS[0] + (target.x - DECK_POS[0]) * e,
        DECK_POS[1] + (target.y - DECK_POS[1]) * e + Math.sin(k * Math.PI) * 0.4,
        DECK_POS[2] + (target.z - DECK_POS[2]) * e,
      );
    } else {
      grp.visible = true;
      grp.position.x = THREE.MathUtils.damp(grp.position.x, target.x, 10, dt);
      grp.position.y = THREE.MathUtils.damp(grp.position.y, target.y + stand * 0.28, 10, dt);
      grp.position.z = THREE.MathUtils.damp(grp.position.z, target.z, 10, dt);
    }
    grp.rotation.y = THREE.MathUtils.damp(grp.rotation.y, yaw, 8, dt);
    grp.rotation.x = THREE.MathUtils.damp(grp.rotation.x, stand, 8, dt);
    const sc = THREE.MathUtils.damp(grp.scale.x, scale, 8, dt);
    grp.scale.set(sc, sc, sc);
    const want = faceUp && k >= 0.55 ? 0 : Math.PI;
    flipAngle.current = THREE.MathUtils.damp(flipAngle.current, want, 9, dt);
    flip.current.rotation.z = flipAngle.current;
  });

  return (
    <group ref={g} visible={false}>
      <group ref={flip}>
        <mesh geometry={cardGeo} material={faceMat} rotation-x={-Math.PI / 2} position-y={0.003} />
        <mesh geometry={cardGeo} material={backMat} rotation-x={Math.PI / 2} position-y={-0.003} />
        {frame && (
          <mesh geometry={frameGeo} material={frame === 'gold' ? goldFrame : peekFrame} rotation-x={-Math.PI / 2} position-y={-0.006} />
        )}
      </group>
    </group>
  );
}

export function BoardCards({ m }: { m: MatchState }) {
  const winning = useMemo(() => {
    const r = m.result;
    if (!r || r.uncontested) return new Set<number>();
    const first = r.pots[0]?.winners[0];
    return new Set(first !== undefined ? r.hands[first]?.best ?? [] : []);
  }, [m.result]);
  return (
    <group>
      {m.board.map((c, i) => (
        <Card3D
          key={`b${c}`}
          card={c}
          faceUp
          position={boardSlot(i)}
          frame={winning.has(c) ? 'gold' : null}
          delay={i < 3 ? i * 140 : 0}
          stand={winning.has(c) ? 0.12 : 0}
        />
      ))}
    </group>
  );
}

/** Opponents' hole cards in front of them: face down, peeked (glowing) or revealed. */
export function HoleCards({ m }: { m: MatchState }) {
  const n = m.players.length;
  const me = m.players[HUMAN];
  const winners = new Set(m.result ? Object.keys(m.result.won).map(Number) : []);
  return (
    <group>
      {m.players.map((p) => {
        const a = seatAngle(p.seat, n);
        const [cx, , cz] = onCircle(a, HOLE_R);
        setAnchor(`hole-${p.seat}`, [cx, TABLE_Y + 0.45, cz]);
        if (p.seat === HUMAN || p.out || !isLive(p) || p.hole.length < 2) return null;
        const known = me?.knows[p.seat] ?? [];
        const revealed = p.revealed;
        const tx = -Math.sin(a);
        const tz = Math.cos(a);
        return p.hole.map((c, i) => {
          const side = i === 0 ? -1 : 1;
          const isKnown = known.includes(c);
          const faceUp = revealed || isKnown;
          const spread = revealed ? 0.34 : 0.2;
          const pos: [number, number, number] = [cx + tx * side * spread, TABLE_Y + 0.02 + i * 0.004, cz + tz * side * spread];
          if (revealed) {
            // Lay revealed cards side by side facing the camera.
            pos[0] = cx + side * 0.3;
            pos[2] = cz;
          }
          return (
            <Card3D
              key={`h${p.seat}-${c}`}
              card={c}
              faceUp={faceUp}
              position={pos}
              yaw={revealed || isKnown ? 0 : faceCenter(a) + side * 0.12}
              stand={revealed ? 0.85 : 0}
              scale={revealed ? 0.95 : SMALL_CARD}
              frame={revealed && winners.has(p.seat) ? 'gold' : !revealed && isKnown ? 'peek' : null}
              delay={(p.seat * 2 + i) * 60}
            />
          );
        });
      })}
    </group>
  );
}
