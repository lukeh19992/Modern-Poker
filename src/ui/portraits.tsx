import type { ReactElement } from 'react';
import type { CharacterId, PetId } from '../config/balance';

const O = '#2b1d3d';

function Eyes({ y = 50, dx = 13, cx = 50, r = 6, angry = false, brow = O }: { y?: number; dx?: number; cx?: number; r?: number; angry?: boolean; brow?: string }) {
  return (
    <g>
      {[-1, 1].map((s) => {
        const x = cx + s * dx;
        // Angry brows slope down toward the nose.
        const inner = angry ? y - r - 3 : y - r - 6;
        const outer = angry ? y - r - 9 : y - r - 6;
        const [y1, y2] = s === -1 ? [outer, inner] : [inner, outer];
        return (
          <g key={s}>
            <ellipse cx={x} cy={y} rx={r} ry={r * 1.25} fill="#fff" stroke={O} strokeWidth={2} />
            <circle cx={x + 1} cy={y + 1} r={r * 0.55} fill="#1b1430" />
            <circle cx={x + 2.5} cy={y - 2} r={r * 0.2} fill="#fff" />
            <path d={`M${x - 7} ${y1} L${x + 7} ${y2}`} stroke={brow} strokeWidth={4} strokeLinecap="round" />
          </g>
        );
      })}
    </g>
  );
}

const CHAR_ART: Record<CharacterId, ReactElement> = {
  knight: (
    <g>
      <path d="M14 100C14 78 30 70 50 70C70 70 86 78 86 100Z" fill="#3f6fd8" stroke={O} strokeWidth={3} />
      <path d="M26 74C40 82 60 82 74 74L74 82C60 90 40 90 26 82Z" fill="#d8342c" stroke={O} strokeWidth={3} />
      <circle cx="50" cy="46" r="27" fill="#f6c9a0" stroke={O} strokeWidth={3} />
      <path d="M22 44C20 22 36 13 52 14C68 15 80 26 77 42C70 34 60 30 52 33C46 27 34 30 22 44Z" fill="#7a4a24" stroke={O} strokeWidth={3} />
      <Eyes y={50} />
      <path d="M43 63C47 66 53 66 57 63" stroke={O} strokeWidth={3} fill="none" strokeLinecap="round" />
    </g>
  ),
  archer: (
    <g>
      <path d="M14 100C14 78 30 70 50 70C70 70 86 78 86 100Z" fill="#8a5a2b" stroke={O} strokeWidth={3} />
      <path d="M50 8C26 8 16 30 18 52C20 70 34 78 50 78C66 78 80 70 82 52C84 30 74 8 50 8Z" fill="#3c9a4a" stroke={O} strokeWidth={3} />
      <ellipse cx="50" cy="50" rx="22" ry="22" fill="#f6c9a0" stroke={O} strokeWidth={3} />
      <path d="M28 40C34 30 66 30 72 40" stroke="#2f7d3b" strokeWidth={6} fill="none" strokeLinecap="round" />
      <Eyes y={52} dx={10} r={5} />
      <path d="M45 64C48 66 52 66 55 64" stroke={O} strokeWidth={3} fill="none" strokeLinecap="round" />
    </g>
  ),
  iceMage: (
    <g>
      <path d="M12 100C14 80 30 72 50 72C70 72 86 80 88 100Z" fill="#4aa3e8" stroke={O} strokeWidth={3} />
      <circle cx="50" cy="50" r="23" fill="#f6c9a0" stroke={O} strokeWidth={3} />
      <path d="M30 60C34 84 66 84 70 60C64 66 36 66 30 60Z" fill="#f4f8ff" stroke={O} strokeWidth={3} />
      <path d="M18 36H82L74 30L56 2L36 26Z" fill="#2f6fd0" stroke={O} strokeWidth={3} strokeLinejoin="round" />
      <path d="M58 18L60 23L65 23L61 26L63 31L58 28L54 31L55 26L51 23L56 23Z" fill="#ffe066" />
      <Eyes y={48} dx={10} r={4.5} brow="#f4f8ff" />
    </g>
  ),
  fireSpirit: (
    <g>
      <path d="M50 4C56 18 66 22 68 34C74 28 76 20 76 14C86 28 90 46 86 62C82 84 68 96 50 96C32 96 18 84 14 62C10 46 16 30 26 20C26 30 30 36 34 38C34 24 42 14 50 4Z" fill="#ff6b2c" stroke={O} strokeWidth={3} />
      <path d="M50 56C60 62 66 70 62 82C58 90 42 90 38 82C34 72 42 64 50 56Z" fill="#ffd23f" />
      <Eyes y={56} angry />
      <path d="M40 72C46 78 54 78 60 72" stroke={O} strokeWidth={3.5} fill="#4a1420" strokeLinecap="round" />
    </g>
  ),
  windSpirit: (
    <g>
      <path d="M22 92C30 80 70 80 78 92" stroke="#5cc8ff" strokeWidth={10} fill="none" strokeLinecap="round" />
      <circle cx="50" cy="48" r="30" fill="#8fd8ff" stroke={O} strokeWidth={3} />
      <path d="M40 24C48 16 62 18 62 28C62 34 54 36 52 30" stroke="#eaf8ff" strokeWidth={5} fill="none" strokeLinecap="round" />
      <Eyes y={52} angry brow="#1d4e89" />
      <path d="M42 68C46 65 54 65 58 68" stroke={O} strokeWidth={3} fill="none" strokeLinecap="round" />
    </g>
  ),
  rockGolem: (
    <g>
      <path d="M12 100L18 76L36 70H64L82 76L88 100Z" fill="#8a7f73" stroke={O} strokeWidth={3} strokeLinejoin="round" />
      <path d="M24 30L40 16H62L78 28L80 56L66 74H36L22 58Z" fill="#a09486" stroke={O} strokeWidth={3} strokeLinejoin="round" />
      <path d="M30 26C38 14 64 14 72 26C62 22 40 22 30 26Z" fill="#5fa84a" stroke={O} strokeWidth={3} />
      <ellipse cx="38" cy="46" rx="6" ry="5" fill="#ffd24a" stroke={O} strokeWidth={2} />
      <ellipse cx="62" cy="46" rx="6" ry="5" fill="#ffd24a" stroke={O} strokeWidth={2} />
      <path d="M30 38L44 40M56 40L70 38" stroke="#5c544b" strokeWidth={5} strokeLinecap="round" />
      <path d="M42 62H58" stroke={O} strokeWidth={3} strokeLinecap="round" />
    </g>
  ),
};

const PET_ART: Record<PetId, ReactElement> = {
  bulldog: (
    <g>
      <path d="M16 36C10 28 16 18 26 22L30 30Z M84 36C90 28 84 18 74 22L70 30Z" fill="#8a5426" stroke={O} strokeWidth={3} />
      <ellipse cx="50" cy="52" rx="34" ry="30" fill="#c08046" stroke={O} strokeWidth={3} />
      <ellipse cx="50" cy="66" rx="22" ry="14" fill="#e8c08a" stroke={O} strokeWidth={3} />
      <ellipse cx="50" cy="58" rx="7" ry="5" fill="#2b1d1d" />
      <Eyes y={44} dx={14} r={5} angry brow="#5a3416" />
      <path d="M22 86C34 92 66 92 78 86" stroke="#2b2b33" strokeWidth={7} fill="none" strokeLinecap="round" />
    </g>
  ),
  phoenix: (
    <g>
      <path d="M40 20L44 6L50 18L56 4L60 20Z" fill="#ff3b1a" stroke={O} strokeWidth={3} strokeLinejoin="round" />
      <path d="M8 60C20 48 30 52 34 58M92 60C80 48 70 52 66 58" stroke="#ff4d1a" strokeWidth={10} strokeLinecap="round" fill="none" />
      <circle cx="50" cy="52" r="28" fill="#ff7a1a" stroke={O} strokeWidth={3} />
      <ellipse cx="50" cy="66" rx="16" ry="12" fill="#ffd23f" />
      <path d="M44 56L56 56L50 66Z" fill="#ffc21a" stroke={O} strokeWidth={2.5} strokeLinejoin="round" />
      <Eyes y={46} dx={12} r={5} />
    </g>
  ),
  turtle: (
    <g>
      <ellipse cx="50" cy="66" rx="40" ry="24" fill="#3e8f4f" stroke={O} strokeWidth={3} />
      <path d="M30 60L40 50H60L70 60L60 72H40Z" fill="#5fb36e" stroke="#2f7040" strokeWidth={3} />
      <circle cx="50" cy="34" r="20" fill="#8fd16a" stroke={O} strokeWidth={3} />
      <Eyes y={32} dx={9} r={4.5} />
      <path d="M44 42C47 45 53 45 56 42" stroke={O} strokeWidth={2.5} fill="none" strokeLinecap="round" />
    </g>
  ),
  fox: (
    <g>
      <path d="M18 38L24 6L42 26Z M82 38L76 6L58 26Z" fill="#ff8a2b" stroke={O} strokeWidth={3} strokeLinejoin="round" />
      <path d="M14 40C14 24 32 20 50 20C68 20 86 24 86 40C86 64 68 84 50 84C32 84 14 64 14 40Z" fill="#ff8a2b" stroke={O} strokeWidth={3} />
      <path d="M30 56C38 52 44 58 50 70C56 58 62 52 70 56C66 74 58 84 50 84C42 84 34 74 30 56Z" fill="#fff" />
      <ellipse cx="50" cy="70" rx="5" ry="4" fill="#1b1430" />
      <Eyes y={44} dx={14} r={5} />
    </g>
  ),
};

export function Portrait({ kind, size = 72 }: { kind: CharacterId; size?: number }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true" className="portrait">
      {CHAR_ART[kind]}
    </svg>
  );
}

export function PetPortrait({ kind, size = 64 }: { kind: PetId; size?: number }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true" className="portrait">
      {PET_ART[kind]}
    </svg>
  );
}
