/**
 * Seeded random numbers (mulberry32). The match keeps its RNG state inside the
 * match object, so a match is fully reproducible from its seed. That matters
 * for tests now and for a server-authoritative version later.
 */

export interface HasRng {
  rng: number;
}

export function nextRandom(holder: HasRng): number {
  let t = (holder.rng = (holder.rng + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Standalone generator for bots, tests and cosmetics (never used for dealing). */
export function makeRng(seed: number): () => number {
  const holder = { rng: seed | 0 };
  return () => nextRandom(holder);
}

export function randomInt(rand: () => number, min: number, max: number): number {
  return min + Math.floor(rand() * (max - min + 1));
}

/** Fisher-Yates shuffle in place. */
export function shuffleInPlace<T>(arr: T[], rand: () => number): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export function newSeed(): number {
  try {
    const a = new Uint32Array(1);
    crypto.getRandomValues(a);
    return a[0] | 0;
  } catch {
    return (Math.random() * 0x7fffffff) | 0;
  }
}
