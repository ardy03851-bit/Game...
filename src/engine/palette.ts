import { PALETTE_SIZE } from '../core/constants';

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

function hex(value: string): Rgb {
  const n = parseInt(value.replace('#', ''), 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

/**
 * The game palette.  Every colour used in the game is an index into this
 * table, which is uploaded to the GPU as a 256x1 texture so colours can be
 * re-mapped at runtime (damage flashes, colour cycling, ...).
 */
export const PALETTE: Rgb[] = [
  hex('#05050c'), // 0  VOID
  hex('#0b0b16'), // 1  INK
  hex('#12122a'), // 2  NIGHT
  hex('#1a1a3a'), // 3  DEEP
  hex('#26264a'), // 4  STEEL
  hex('#33335c'), // 5  SLATE
  hex('#44447a'), // 6  INDIGO
  hex('#5a5a99'), // 7  VIOLET
  hex('#7b7bb0'), // 8  FOG
  hex('#a4a4c8'), // 9  MIST
  hex('#e2e2ee'), // 10 PAPER
  hex('#f8f8ff'), // 11 WHITE
  hex('#08131f'), // 12 ABYSS
  hex('#0e2740'), // 13 NAVY
  hex('#16456b'), // 14 OCEAN
  hex('#2372a0'), // 15 AZURE
  hex('#43a7cf'), // 16 SKY
  hex('#9fd8ea'), // 17 PALE
  hex('#0d2a24'), // 18 DEEPSEA
  hex('#175139'), // 19 FOREST
  hex('#2a8c56'), // 20 LEAF
  hex('#55d18a'), // 21 MINT
  hex('#a9f0c2'), // 22 PALEMINT
  hex('#4a2c1a'), // 23 BARK
  hex('#7a4a26'), // 24 WOOD
  hex('#c78a3c'), // 25 AMBER
  hex('#ffc766'), // 26 GOLD
  hex('#ffe6b0'), // 27 PALEGOLD
  hex('#5c1a1f'), // 28 BLOOD
  hex('#c0363f'), // 29 CRIMSON
  hex('#ff7b86'), // 30 ROSE
  hex('#b04ad6'), // 31 ORCHID
];

/** Named palette indices. */
export const C = {
  VOID: 0,
  INK: 1,
  NIGHT: 2,
  DEEP: 3,
  STEEL: 4,
  SLATE: 5,
  INDIGO: 6,
  VIOLET: 7,
  FOG: 8,
  MIST: 9,
  PAPER: 10,
  WHITE: 11,
  ABYSS: 12,
  NAVY: 13,
  OCEAN: 14,
  AZURE: 15,
  SKY: 16,
  PALE: 17,
  DEEPSEA: 18,
  FOREST: 19,
  LEAF: 20,
  MINT: 21,
  PALEMINT: 22,
  BARK: 23,
  WOOD: 24,
  AMBER: 25,
  GOLD: 26,
  PALEGOLD: 27,
  BLOOD: 28,
  CRIMSON: 29,
  ROSE: 30,
  ORCHID: 31,
} as const;

/** Expand the palette into the flat RGBA byte array used by the GPU. */
export function packPalette(): Uint8Array {
  const data = new Uint8Array(PALETTE_SIZE * 4);
  for (let i = 0; i < PALETTE_SIZE; i++) {
    const c = PALETTE[i] ?? PALETTE[0];
    data[i * 4 + 0] = c.r;
    data[i * 4 + 1] = c.g;
    data[i * 4 + 2] = c.b;
    data[i * 4 + 3] = 255;
  }
  return data;
}
