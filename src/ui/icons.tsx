import { ICON_ART } from '../art/paths';

export function Icon({ name, size = 24, className }: { name: string; size?: number; className?: string }) {
  const shapes = ICON_ART[name];
  if (!shapes) return null;
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={className} aria-hidden="true" focusable="false">
      {shapes.map((s, i) => (
        <path
          key={i}
          d={s.d}
          fill={s.fill ?? 'none'}
          stroke={s.stroke}
          strokeWidth={s.width}
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={s.opacity}
        />
      ))}
    </svg>
  );
}

const GLYPHS: Record<string, string> = {
  close: 'M6 6L18 18M18 6L6 18',
  back: 'M15 5L8 12L15 19',
  gear: 'M12 8.5A3.5 3.5 0 1 0 12 15.5A3.5 3.5 0 1 0 12 8.5ZM19.4 13.5L21 12L19.4 10.5L19.8 8.3L17.7 7.6L17 5.5L14.8 5.9L13.4 4.2L12 5.5L10.6 4.2L9.2 5.9L7 5.5L6.3 7.6L4.2 8.3L4.6 10.5L3 12L4.6 13.5L4.2 15.7L6.3 16.4L7 18.5L9.2 18.1L10.6 19.8L12 18.5L13.4 19.8L14.8 18.1L17 18.5L17.7 16.4L19.8 15.7Z',
  soundOn: 'M4 9H8L13 5V19L8 15H4ZM16 9C17.5 10.5 17.5 13.5 16 15M18.5 6.5C21.5 9.5 21.5 14.5 18.5 17.5',
  soundOff: 'M4 9H8L13 5V19L8 15H4ZM17 9L22 14M22 9L17 14',
  log: 'M5 6H19M5 12H19M5 18H13',
  help: 'M9 9C9 6.5 15 6.5 15 9.5C15 11.5 12 11.8 12 14M12 18V18.2',
  plus: 'M12 5V19M5 12H19',
  minus: 'M5 12H19',
  shop: 'M4 9L6 4H18L20 9M4 9H20V20H4ZM9 20V14H15V20',
  deck: 'M7 4H17V20H7ZM4 7V17M20 7V17',
  swords: 'M5 19L19 5M14 5H19V10M5 5L19 19M10 19H5V14',
  book: 'M5 5C8 4 11 4 12 6C13 4 16 4 19 5V19C16 18 13 18 12 20C11 18 8 18 5 19ZM12 6V20',
  check: 'M5 12.5L10 17L19 7',
  info: 'M12 11V17M12 7V7.2',
  cloud: 'M7 18H17A4 4 0 0 0 17 10A5.5 5.5 0 0 0 6.5 10.5A3.8 3.8 0 0 0 7 18Z',
};

export function Glyph({ name, size = 22, className }: { name: keyof typeof GLYPHS | string; size?: number; className?: string }) {
  const d = GLYPHS[name];
  if (!d) return null;
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={className} aria-hidden="true" focusable="false">
      <path d={d} fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
