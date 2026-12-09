import {
  GLYPH_ASCII_BASE,
  GLYPH_BLOCK_FULL,
  GLYPH_DOT,
  GLYPH_FRAME,
  GLYPH_HLINE,
  GLYPH_TRIANGLE,
} from '../core/constants';
import { C } from './palette';

export interface SpriteMaterial {
  /** Atlas slot of the glyph to draw. */
  glyph: number;
  /** Palette index of the foreground colour. */
  color: number;
}

export interface Sprite {
  /** One string per row; every row must have the same length. */
  rows: string[];
  /** Maps the characters used in `rows` to their material. */
  materials: Record<string, SpriteMaterial | null>;
  width: number;
  height: number;
}

/** Atlas slot for a printable ASCII character. */
export function asciiGlyph(ch: string): number {
  return ch.charCodeAt(0) - GLYPH_ASCII_BASE;
}

/**
 * Materials shared by the sprites.  Most characters draw themselves; a few
 * (like "@") are mapped to procedurally generated glyphs so solid shapes can
 * be built out of characters.
 */
export const MATERIALS: Record<string, SpriteMaterial | null> = {
  ' ': null,
  '.': { glyph: asciiGlyph('.'), color: C.MIST },
  '-': { glyph: asciiGlyph('-'), color: C.FOG },
  '_': { glyph: asciiGlyph('_'), color: C.FOG },
  '/': { glyph: asciiGlyph('/'), color: C.MIST },
  '\\': { glyph: asciiGlyph('\\'), color: C.MIST },
  '|': { glyph: asciiGlyph('|'), color: C.MIST },
  '^': { glyph: GLYPH_TRIANGLE, color: C.FOG },
  'v': { glyph: asciiGlyph('v'), color: C.SLATE },
  'o': { glyph: asciiGlyph('o'), color: C.MINT },
  '@': { glyph: GLYPH_BLOCK_FULL, color: C.STEEL },
  '#': { glyph: asciiGlyph('#'), color: C.SLATE },
  '*': { glyph: asciiGlyph('*'), color: C.GOLD },
  '+': { glyph: asciiGlyph('+'), color: C.PALE },
  '=': { glyph: asciiGlyph('='), color: C.STEEL },
  ':': { glyph: asciiGlyph(':'), color: C.SLATE },
  '~': { glyph: GLYPH_HLINE, color: C.FOG },
  '"': { glyph: GLYPH_FRAME, color: C.FOG },
};

function makeSprite(rows: string[], materials: Record<string, SpriteMaterial | null> = MATERIALS): Sprite {
  return {
    rows,
    materials,
    width: rows[0]?.length ?? 0,
    height: rows.length,
  };
}

/**
 * The player character: a little astronaut.
 *
 * Six columns wide (three visual units) and seven rows tall, which reads as
 * a person on screen thanks to the 1:2 cell aspect ratio.
 */
export const PLAYER_IDLE = makeSprite([
  ' ..-..',
  '.----.',
  '| oo |',
  '| \\/ |',
  ' \\___/',
  ' @@@@ ',
  ' /| |\\',
]);

export const PLAYER_WALK_A = makeSprite([
  ' ..-..',
  '.----.',
  '| oo |',
  '| \\/ |',
  ' \\___/',
  ' @@@@ ',
  ' /| |\\',
]);

export const PLAYER_WALK_B = makeSprite([
  ' ..-..',
  '.----.',
  '| oo |',
  '| \\/ |',
  ' \\___/',
  ' @@@@ ',
  '  |/  ',
]);

export const PLAYER_WALK_C = makeSprite([
  ' ..-..',
  '.----.',
  '| oo |',
  '| \\/ |',
  ' \\___/',
  ' @@@@ ',
  '\\| |/ ',
]);

export const PLAYER_WALK_D = makeSprite([
  ' ..-..',
  '.----.',
  '| oo |',
  '| \\/ |',
  ' \\___/',
  ' @@@@ ',
  '  |\\  ',
]);

export const PLAYER_JUMP = makeSprite([
  ' ..-..',
  '.----.',
  '| oo |',
  '| \\/ |',
  ' \\___/',
  ' @@@@ ',
  '  /\\  ',
]);

export const PLAYER_FALL = makeSprite([
  ' ..-..',
  '.----.',
  '| oo |',
  '| \\/ |',
  ' \\___/',
  ' @@@@ ',
  ' /| |\\',
]);

/** A collectable mote. */
export const MOTE = makeSprite([
  ' *',
], {
  ' ': null,
  '*': { glyph: asciiGlyph('*'), color: C.GOLD },
});

/** A small burst of light used when a mote is collected. */
export const BURST = makeSprite([
  '.+*+.',
  '+#*#+',
  '.+*+.',
], {
  ' ': null,
  '.': { glyph: GLYPH_DOT, color: C.PALEGOLD },
  '+': { glyph: asciiGlyph('+'), color: C.GOLD },
  '*': { glyph: asciiGlyph('*'), color: C.PALEGOLD },
  '#': { glyph: asciiGlyph('#'), color: C.AMBER },
});

/** Walk cycle: frames and the vertical bob applied to each of them. */
export interface SpriteFrame {
  sprite: Sprite;
  offsetX: number;
  offsetY: number;
}

export const PLAYER_WALK_CYCLE: SpriteFrame[] = [
  { sprite: PLAYER_WALK_A, offsetX: 0, offsetY: 0 },
  { sprite: PLAYER_WALK_B, offsetX: 0, offsetY: -0.22 },
  { sprite: PLAYER_WALK_C, offsetX: 0, offsetY: 0 },
  { sprite: PLAYER_WALK_D, offsetX: 0, offsetY: -0.22 },
];
