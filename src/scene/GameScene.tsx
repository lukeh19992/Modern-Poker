import { advance, Canvas, useFrame, useThree } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { MatchState, Player } from '../engine/types';
import type { Loadout } from '../meta/progression';
import { useGame, type Reaction } from '../state/store';
import { BoardCards, HoleCards } from './Cards3D';
import { cardTexture } from './cardTextures';
import { Character, type Mood } from './characters/Character';
import { Pet, ShieldBubble } from './characters/Pet';
import { TableChips } from './Chips';
import { Effects, FX_DURATION } from './fx/Effects';
import { LabelProjector, setAnchor } from './labels';
import { faceCenter, onCircle, PET_R, SEAT_R, seatAngle, TABLE_R, TABLE_Y } from './layout';
import { blobMaterial } from './materials';
import { TableModel, World } from './World';
import { viewport } from './viewport';

const TEST_MODE = typeof location !== 'undefined' && /[?&]test=1/.test(location.search);

// Automated checks run with the render loop stopped and draw frames on demand.
if (TEST_MODE) {
  let t = 0;
  (window as unknown as { __mpFrames: (n: number) => void }).__mpFrames = (n: number) => {
    for (let i = 0; i < n; i++) {
      t += 1 / 20;
      advance(t, true);
    }
  };
}

function Blob({ scale = 0.8, y = 0.015 }: { scale?: number; y?: number }) {
  const m = useMemo(() => blobMaterial(), []);
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={y} material={m} scale={[scale, scale, 1]}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  );
}

const fitScratch = new THREE.PerspectiveCamera();
const fitV = new THREE.Vector3();

/**
 * Find the camera distance (along `dir` from `target`) at which every point fits
 * inside the free part of the screen, given the current projection setup.
 */
function fitDistance(
  base: THREE.PerspectiveCamera,
  target: THREE.Vector3,
  dir: THREE.Vector3,
  points: THREE.Vector3[],
  box: { left: number; right: number; top: number; bottom: number },
): number {
  const cam = fitScratch;
  cam.fov = base.fov;
  cam.aspect = base.aspect;
  cam.near = base.near;
  cam.far = base.far;
  cam.view = base.view ? { ...base.view } : null;
  cam.updateProjectionMatrix();
  let lo = 2;
  let hi = 80;
  for (let i = 0; i < 24; i++) {
    const d = (lo + hi) / 2;
    cam.position.copy(target).addScaledVector(dir, d);
    cam.lookAt(target);
    cam.updateMatrixWorld();
    let ok = true;
    for (const p of points) {
      fitV.copy(p).project(cam);
      if (fitV.z > 1 || fitV.x < box.left || fitV.x > box.right || fitV.y > box.top || fitV.y < box.bottom) {
        ok = false;
        break;
      }
    }
    if (ok) hi = d;
    else lo = d;
  }
  return hi;
}

function CameraRig({ mode, n }: { mode: 'game' | 'menu'; n: number }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const look = useRef(new THREE.Vector3(0, 1, 2));
  const lastKey = useRef('');
  const dist = useRef(12);
  const goal = useMemo(() => new THREE.Vector3(), []);
  const goalLook = useMemo(() => new THREE.Vector3(), []);
  const dir = useMemo(() => new THREE.Vector3(), []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.1);
    const W = size.width;
    const H = size.height;
    const portrait = W / Math.max(1, H) < 0.9;
    const fov = mode === 'game' ? (portrait ? 44 : 36) : portrait ? 36 : 30;
    const shift = Math.max(0, Math.round((mode === 'game' ? viewport.dockPx : viewport.menuDockPx) - viewport.topPx));
    const side = mode === 'game' ? 0 : Math.max(0, Math.round(viewport.sidePx));

    // Projection: a virtual view bigger than the canvas keeps the table centred in the free gap.
    const key = `${mode}:${n}:${W}x${H}:${shift}:${side}:${Math.round(viewport.topPx)}:${Math.round(viewport.dockPx)}:${Math.round(viewport.menuDockPx)}`;
    if (key !== lastKey.current) {
      lastKey.current = key;
      camera.fov = fov;
      camera.aspect = (W + side) / Math.max(1, H + shift);
      if (shift > 0 || side > 0) camera.setViewOffset(W + side, H + shift, side, shift, W, H);
      else camera.clearViewOffset();
      camera.updateProjectionMatrix();

      // Fit the important points into the free area.
      const top = 1 - (2 * viewport.topPx) / H;
      const bottom = -1 + (2 * (mode === 'game' ? viewport.dockPx : viewport.menuDockPx)) / H;
      const right = 1 - (2 * side) / W;
      // Name plates are centred on seats, so keep half a plate of room at the sides.
      const plateHalf = W < 760 ? 46 : 70;
      const mx = mode === 'game' ? plateHalf / W : 24 / W;
      const box = { left: -1 + mx * 2, right: right - mx * 2, top: top - (mode === 'game' ? 16 : 30) / H, bottom: bottom + (mode === 'game' ? 8 : 40) / H };
      const points: THREE.Vector3[] = [];
      if (mode === 'game') {
        dir.set(0, portrait ? 1.45 : 1.05, 1).normalize();
        for (let i = 0; i < n; i++) {
          const a = seatAngle(i, n);
          const [x, , z] = onCircle(a, SEAT_R);
          // Opponents: their name plates sit above their heads. You: only your shoulders need to show.
          points.push(new THREE.Vector3(x, i === 0 ? 1.0 : 2.55, z));
          points.push(new THREE.Vector3(x * 1.08, 0.3, z * 1.08));
        }
        for (let k = 0; k < 8; k++) {
          const [x, , z] = onCircle((k / 8) * Math.PI * 2, TABLE_R + 0.2);
          points.push(new THREE.Vector3(x, TABLE_Y, z));
        }
      } else {
        dir.set(0, 0.2, 1).normalize();
        points.push(
          new THREE.Vector3(-0.7, 0, 3.75),
          new THREE.Vector3(1.55, 0, 3.95),
          new THREE.Vector3(-0.7, 1.9, 3.75),
          new THREE.Vector3(0.7, 2.75, 2.9),
          new THREE.Vector3(-0.9, 2.75, 2.9),
        );
      }
      // Aim at the middle of everything that has to be on screen.
      const bb = new THREE.Box3().setFromPoints(points);
      bb.getCenter(goalLook);
      dist.current = fitDistance(camera, goalLook, dir, points, box);
      // Keep the fog behind the island however far the camera sits.
      const fog = state.scene.fog as THREE.Fog | null;
      if (fog) {
        fog.near = dist.current + 6;
        fog.far = dist.current + 45;
      }
    }

    goal.copy(goalLook).addScaledVector(dir, dist.current);
    if (mode === 'menu') goal.x += Math.sin(state.clock.elapsedTime * 0.18) * 0.5;

    // Shake on Earthquake.
    const { fx, save } = useGame.getState();
    if (!save.settings.reduceMotion) {
      const now = performance.now();
      const quake = fx.find((f) => f.kind === 'earthquake' && now - f.at < FX_DURATION.earthquake * 0.7);
      if (quake) {
        const k = 1 - (now - quake.at) / (FX_DURATION.earthquake * 0.7);
        goal.x += (Math.random() - 0.5) * 0.25 * k;
        goal.y += (Math.random() - 0.5) * 0.2 * k;
      }
    }

    const speed = mode === 'game' ? 4 : 2.5;
    camera.position.x = THREE.MathUtils.damp(camera.position.x, goal.x, speed * 2, dt);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, goal.y, speed, dt);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, goal.z, speed, dt);
    look.current.x = THREE.MathUtils.damp(look.current.x, goalLook.x, speed, dt);
    look.current.y = THREE.MathUtils.damp(look.current.y, goalLook.y, speed, dt);
    look.current.z = THREE.MathUtils.damp(look.current.z, goalLook.z, speed, dt);
    camera.lookAt(look.current);
  }, -1);
  return null;
}

function seatMood(p: Player, thinking: number): Mood {
  if (p.folded) return 'folded';
  if (thinking === p.seat) return 'thinking';
  return 'idle';
}

function Seat({ p, n, mood, reaction, focus }: { p: Player; n: number; mood: Mood; reaction?: Reaction; focus: THREE.Vector3 | null }) {
  const a = seatAngle(p.seat, n);
  const pos = onCircle(a, SEAT_R);
  const petAngle = a + (n === 2 ? 0.55 : 0.42);
  const petPos = onCircle(petAngle, PET_R);
  setAnchor(`plate-${p.seat}`, [pos[0], 1.92, pos[2]]);
  if (p.out) return null;
  return (
    <>
      <group position={pos} rotation-y={faceCenter(a)}>
        <Character kind={p.character} mood={mood} reaction={reaction} focus={focus} seed={p.seat + 1} />
        {p.shield && <ShieldBubble />}
        <Blob scale={0.75} />
      </group>
      {p.pet && (
        <group position={petPos} rotation-y={faceCenter(a)}>
          <Pet kind={p.pet} reaction={reaction} seed={p.seat} />
          {p.pet !== 'phoenix' && <Blob scale={0.42} />}
        </group>
      )}
    </>
  );
}

function TableContents({ m }: { m: MatchState }) {
  const reactions = useGame((s) => s.reactions);
  const thinking = useGame((s) => s.thinking);
  const n = m.players.length;
  const focusSeat = thinking >= 0 ? thinking : m.toAct;
  const focus = useMemo(() => {
    if (focusSeat < 0) return new THREE.Vector3(0, 0.8, 0);
    const [x, , z] = onCircle(seatAngle(focusSeat, n), SEAT_R);
    return new THREE.Vector3(x, 1.3, z);
  }, [focusSeat, n]);
  return (
    <>
      {m.players.map((p) => (
        <Seat
          key={p.seat}
          p={p}
          n={n}
          mood={seatMood(p, thinking)}
          reaction={reactions[p.seat]}
          focus={p.seat === focusSeat ? new THREE.Vector3(0, 0.8, 0) : focus}
        />
      ))}
      <BoardCards m={m} />
      <HoleCards m={m} />
      <TableChips m={m} />
      <Effects n={n} />
    </>
  );
}

/** 5 of Fire, 4 of Water, 6 of Earth: the cards from the key art. */
/** Drop the pixel ratio on devices that can't hold a smooth frame rate. */
function AdaptiveResolution() {
  const setDpr = useThree((s) => s.setDpr);
  const stats = useRef({ t: 0, n: 0, level: 0 });
  useFrame((_, delta) => {
    const st = stats.current;
    st.t += delta;
    st.n++;
    if (st.t < 2.5) return;
    const fps = st.n / st.t;
    st.t = 0;
    st.n = 0;
    const base = Math.min(window.devicePixelRatio || 1, 1.75);
    if (fps < 42 && st.level < 2) st.level++;
    else if (fps > 57 && st.level > 0) st.level--;
    else return;
    setDpr(st.level === 0 ? base : st.level === 1 ? Math.max(1, base * 0.75) : 1);
  });
  return null;
}

const FLOAT_CARDS = [12, 9, 18];

function FloatingCards() {
  const g = useRef<THREE.Group>(null!);
  const mats = useMemo(
    () => FLOAT_CARDS.map((c) => new THREE.MeshBasicMaterial({ map: cardTexture(c), transparent: true, side: THREE.DoubleSide })),
    [],
  );
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    g.current.children.forEach((c, i) => {
      c.position.y = 2.38 + Math.sin(t * 1.2 + i) * 0.05 + (i === 1 ? 0.1 : 0);
      c.rotation.z = (1 - i) * 0.18 + Math.sin(t * 0.9 + i) * 0.03;
    });
  });
  return (
    <group ref={g} position={[-0.1, 0, 2.9]}>
      {mats.map((m, i) => (
        <mesh key={i} material={m} position={[(i - 1) * 0.6, 2.38, i === 1 ? 0.05 : 0]} scale={0.9}>
          <planeGeometry args={[0.56, 0.8]} />
        </mesh>
      ))}
    </group>
  );
}

function Showcase({ loadout }: { loadout: Loadout }) {
  const reactions = useGame((s) => s.reactions);
  return (
    <>
      <group position={[0, 0, 3.75]}>
        <Character kind={loadout.character} mood="idle" showcase seed={3} reaction={reactions[-1]} />
        <Blob scale={0.8} />
      </group>
      {loadout.pet && (
        <group position={[1.05, 0, 3.95]} rotation-y={-0.35}>
          <Pet kind={loadout.pet} seed={1} />
          {loadout.pet !== 'phoenix' && <Blob scale={0.45} />}
        </group>
      )}
      <FloatingCards />
    </>
  );
}

export function GameScene() {
  const screen = useGame((s) => s.screen);
  const match = useGame((s) => s.match);
  const loadout = useGame((s) => s.save.loadout);
  const inGame = (screen === 'game' || screen === 'results') && !!match;

  return (
    <Canvas
      className="scene"
      dpr={[1, 1.75]}
      frameloop={TEST_MODE ? 'never' : 'always'}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      camera={{ fov: 36, position: [0, 3, 12], near: 0.1, far: 140 }}
      onCreated={({ gl }) => {
        gl.setClearColor(0x000000, 0);
        if (TEST_MODE) (window as unknown as { __mpGl: unknown }).__mpGl = gl;
      }}
    >
      <fog attach="fog" args={['#a6defb', 22, 60]} />
      <hemisphereLight args={['#e6f6ff', '#5e9a3e', 1.0]} />
      <ambientLight intensity={0.35} />
      <directionalLight position={[5, 11, 7]} intensity={1.7} color="#fff6e0" />
      <CameraRig mode={inGame ? 'game' : 'menu'} n={match?.players.length ?? 0} />
      <World />
      <TableModel />
      {inGame && match ? <TableContents m={match} /> : <Showcase loadout={loadout} />}
      <LabelProjector />
      {!TEST_MODE && <AdaptiveResolution />}
    </Canvas>
  );
}

