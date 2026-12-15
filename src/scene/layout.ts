/** Table geometry shared by the 3D scene and the HUD. All sizes in world units. */

export const TABLE_Y = 0.8;
export const TABLE_R = 2.45;
export const SEAT_R = 3.2;
export const PET_R = 3.55;
export const HOLE_R = 1.78;
export const BET_R = 1.32;
export const CARD_W = 0.56;
export const CARD_H = 0.8;
export const SMALL_CARD = 0.72;

export function seatAngle(seat: number, n: number): number {
  return Math.PI / 2 + (seat * Math.PI * 2) / n;
}

export function onCircle(angle: number, r: number, y = 0): [number, number, number] {
  return [Math.cos(angle) * r, y, Math.sin(angle) * r];
}

/** Rotation (around Y) that makes a model facing +Z look at the table centre from this angle. */
export function faceCenter(angle: number): number {
  const x = Math.cos(angle);
  const z = Math.sin(angle);
  return Math.atan2(-x, -z);
}

export function boardSlot(i: number): [number, number, number] {
  return [-1.36 + i * 0.68, TABLE_Y + 0.012, -0.18];
}

export const POT_POS: [number, number, number] = [0, TABLE_Y, 0.66];
export const DECK_POS: [number, number, number] = [0, TABLE_Y + 1.4, -0.9];
