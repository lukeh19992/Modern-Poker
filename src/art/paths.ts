/**
 * Vector artwork shared by the DOM icons (SVG) and the 3D card textures (canvas Path2D).
 * Every path uses a 0..100 box.
 */

export interface Shape {
  d: string;
  fill?: string;
  stroke?: string;
  width?: number;
  opacity?: number;
}

export const SUIT_COLOR = {
  fire: '#f2551d',
  water: '#1f7fe0',
  earth: '#8a5a2b',
  wind: '#16a37f',
} as const;

export const SUIT_ART: Record<keyof typeof SUIT_COLOR, Shape[]> = {
  fire: [
    { d: 'M50 4C53 20 66 30 72 42C80 56 80 72 72 83C65 92 57 96 50 96C38 96 26 88 23 74C20 60 27 48 35 39C36 48 40 54 46 56C44 40 46 22 50 4Z', fill: '#f2551d' },
    { d: 'M51 44C56 55 65 62 65 74C65 84 58 91 50 91C42 91 35 84 35 76C35 68 40 62 45 57C46 63 49 67 52 67C51 60 50 52 51 44Z', fill: '#ffc93c' },
  ],
  water: [
    { d: 'M50 5C57 22 77 42 77 64C77 80 65 94 50 94C35 94 23 80 23 64C23 42 43 22 50 5Z', fill: '#1f7fe0' },
    { d: 'M37 62C37 53 41 46 46 40C44 49 43 57 45 67C46 73 41 75 39 71C38 68 37 65 37 62Z', fill: '#cfeaff', opacity: 0.85 },
  ],
  earth: [
    { d: 'M12 72L21 42L42 21L67 25L86 46L89 71L74 88L39 91Z', fill: '#8a5a2b' },
    { d: 'M42 21L67 25L86 46L49 49Z', fill: '#b98250' },
    { d: 'M12 72L21 42L49 49L39 91Z', fill: '#6e4520' },
    { d: 'M49 49L86 46M49 49L74 88M42 21L49 49', stroke: '#5a3818', width: 3 },
  ],
  wind: [
    { d: 'M12 36H60C72 36 79 26 72 18C66 11 53 14 55 25', stroke: '#16a37f', width: 9 },
    { d: 'M8 55H76C88 55 93 69 83 77C75 83 63 77 67 68', stroke: '#16a37f', width: 9 },
    { d: 'M18 74H47', stroke: '#16a37f', width: 9 },
  ],
};

export const ICON_ART: Record<string, Shape[]> = {
  fire: SUIT_ART.fire,
  water: SUIT_ART.water,
  earth: SUIT_ART.earth,
  wind: SUIT_ART.wind,
  earthquake: [
    { d: 'M6 58L28 48L42 57L57 44L74 53L94 46V86H6Z', fill: '#a86b32' },
    { d: 'M6 58L28 48L42 57L57 44L74 53L94 46V56L74 63L57 54L42 66L28 58L6 68Z', fill: '#7dc84a' },
    { d: 'M56 46L47 62L59 70L48 86', stroke: '#3b2410', width: 5 },
    { d: 'M20 34L26 26L32 33L27 38Z M70 30L78 22L84 31L76 36Z', fill: '#8a5a2b' },
  ],
  tide: [
    { d: 'M6 64C17 50 30 49 40 59C48 67 58 67 65 58C71 50 69 39 59 36C72 27 91 38 93 58V90H6Z', fill: '#1f7fe0' },
    { d: 'M59 36C72 27 91 38 93 58C86 48 76 44 66 47C70 42 66 37 59 36Z', fill: '#cfeaff' },
    { d: 'M6 78C20 72 32 84 46 78C60 72 72 84 93 76V90H6Z', fill: '#155fb0' },
  ],
  gust: SUIT_ART.wind,
  shield: [
    { d: 'M50 5L87 18V46C87 70 71 86 50 95C29 86 13 70 13 46V18Z', fill: '#8c6cf0' },
    { d: 'M50 15L78 25V46C78 64 66 77 50 84Z', fill: '#b6a3ff' },
    { d: 'M50 5L87 18V46C87 70 71 86 50 95C29 86 13 70 13 46V18Z', stroke: '#4b2fb3', width: 4 },
  ],
  swapHands: [
    { d: 'M16 44C20 25 40 13 61 20L58 8L84 27L58 43L60 31C45 26 32 32 28 46Z', fill: '#ff8a1f' },
    { d: 'M84 56C80 75 60 87 39 80L42 92L16 73L42 57L40 69C55 74 68 68 72 54Z', fill: '#ffb347' },
  ],
  mulliganCurse: [
    { d: 'M50 8C27 8 14 25 14 46C14 59 21 68 30 72V88C30 92 34 94 38 92L44 88L50 93L56 88L62 92C66 94 70 92 70 88V72C79 68 86 59 86 46C86 25 73 8 50 8Z', fill: '#9b4dff' },
    { d: 'M30 44C30 37 36 33 41 35C46 37 46 46 42 51C38 55 30 52 30 44Z M70 44C70 37 64 33 59 35C54 37 54 46 58 51C62 55 70 52 70 44Z', fill: '#2a1145' },
    { d: 'M46 60L50 54L54 60Z', fill: '#2a1145' },
  ],
  xray: [
    { d: 'M5 50C18 27 34 17 50 17C66 17 82 27 95 50C82 73 66 83 50 83C34 83 18 73 5 50Z', fill: '#e9fff1' },
    { d: 'M50 26A24 24 0 1 1 49.9 26Z', fill: '#22c55e' },
    { d: 'M50 38A12 12 0 1 1 49.9 38Z', fill: '#0b3d1e' },
    { d: 'M44 38A5 5 0 1 1 43.9 38Z', fill: '#ffffff' },
    { d: 'M5 50C18 27 34 17 50 17C66 17 82 27 95 50C82 73 66 83 50 83C34 83 18 73 5 50Z', stroke: '#15803d', width: 4 },
  ],
  luckyStreak: [
    { d: 'M50 48C38 46 28 38 30 26C32 16 44 14 50 24C56 14 68 16 70 26C72 38 62 46 50 48Z', fill: '#22c55e' },
    { d: 'M50 52C38 54 28 62 30 74C32 84 44 86 50 76C56 86 68 84 70 74C72 62 62 54 50 52Z', fill: '#22c55e' },
    { d: 'M48 50C46 38 38 28 26 30C16 32 14 44 24 50C14 56 16 68 26 70C38 72 46 62 48 50Z', fill: '#16a34a' },
    { d: 'M52 50C54 38 62 28 74 30C84 32 86 44 76 50C86 56 84 68 74 70C62 72 54 62 52 50Z', fill: '#16a34a' },
    { d: 'M52 56C56 70 62 82 74 92', stroke: '#15803d', width: 6 },
  ],
  coin: [
    { d: 'M50 4A46 46 0 1 1 49.9 4Z', fill: '#f5b700' },
    { d: 'M50 12A38 38 0 1 1 49.9 12Z', fill: '#ffd447' },
    { d: 'M50 24L57 41L75 42L61 53L66 71L50 61L34 71L39 53L25 42L43 41Z', fill: '#f5a300' },
  ],
  gem: [
    { d: 'M26 12H74L94 38L50 92L6 38Z', fill: '#d946ef' },
    { d: 'M26 12H74L66 38H34Z', fill: '#f0abfc' },
    { d: 'M6 38H94L50 92Z', fill: '#a21caf' },
    { d: 'M34 38L50 92L66 38Z', fill: '#c026d3' },
  ],
  energy: [
    { d: 'M50 4C58 22 80 42 80 64C80 82 67 96 50 96C33 96 20 82 20 64C20 42 42 22 50 4Z', fill: '#e040fb' },
    { d: 'M36 62C36 52 41 44 46 38C44 48 43 57 45 68C46 74 41 76 39 72C37 69 36 66 36 62Z', fill: '#fbd3ff' },
  ],
  trophy: [
    { d: 'M26 10H74V40C74 56 63 66 50 66C37 66 26 56 26 40Z', fill: '#f5b700' },
    { d: 'M26 18H12V30C12 42 20 48 28 48M74 18H88V30C88 42 80 48 72 48', stroke: '#f5b700', width: 7 },
    { d: 'M44 64H56V78H44Z', fill: '#d89a00' },
    { d: 'M30 78H70V92H30Z', fill: '#8a5a2b' },
    { d: 'M38 18H46V50C40 48 38 42 38 36Z', fill: '#ffe27a' },
  ],
  skull: [
    { d: 'M50 8C28 8 14 24 14 44C14 58 22 66 30 70V86H70V70C78 66 86 58 86 44C86 24 72 8 50 8Z', fill: '#e2e8f0' },
    { d: 'M30 42A10 10 0 1 1 29.9 42Z M70 42A10 10 0 1 1 69.9 42Z', fill: '#334155' },
    { d: 'M44 74V86M56 74V86', stroke: '#334155', width: 4 },
  ],
  chips: [
    { d: 'M50 6A44 44 0 1 1 49.9 6Z', fill: '#e53935' },
    { d: 'M50 18A32 32 0 1 1 49.9 18Z', fill: '#ffffff' },
    { d: 'M50 24A26 26 0 1 1 49.9 24Z', fill: '#e53935' },
    { d: 'M46 6H54V18H46Z M46 82H54V94H46Z M6 46H18V54H6Z M82 46H94V54H82Z', fill: '#ffffff' },
  ],
  chest: [
    { d: 'M10 40H90V88H10Z', fill: '#a0612b' },
    { d: 'M10 40C10 20 26 12 50 12C74 12 90 20 90 40Z', fill: '#c17a3a' },
    { d: 'M10 40H90V50H10Z', fill: '#f5b700' },
    { d: 'M42 44H58V64H42Z', fill: '#ffd447' },
    { d: 'M24 12V88M76 12V88', stroke: '#f5b700', width: 6 },
  ],
  eye: [
    { d: 'M5 50C18 27 34 17 50 17C66 17 82 27 95 50C82 73 66 83 50 83C34 83 18 73 5 50Z', fill: '#ffffff' },
    { d: 'M50 30A20 20 0 1 1 49.9 30Z', fill: '#1f7fe0' },
    { d: 'M50 40A10 10 0 1 1 49.9 40Z', fill: '#0b2545' },
  ],
  lock: [
    { d: 'M30 44V32C30 20 39 12 50 12C61 12 70 20 70 32V44', stroke: '#64748b', width: 9 },
    { d: 'M20 44H80V90H20Z', fill: '#94a3b8' },
    { d: 'M46 60H54V76H46Z', fill: '#334155' },
  ],
};
