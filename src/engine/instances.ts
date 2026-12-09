import type { Grid } from './grid';
import type { Sprite } from './sprites';

/** A single glyph placed on the sub-cell grid. */
export interface SpriteInstance {
  /** Top-left corner, in cells. */
  x: number;
  y: number;
  /** Size, in cells. */
  w: number;
  h: number;
  /** Atlas slot. */
  glyph: number;
  /** Foreground palette index. */
  fg: number;
  /** Background palette index (only used when `opaqueBg`). */
  bg: number;
  /** When true the cell is fully covered by its background colour. */
  opaqueBg: boolean;
  /** Emissive amount, 0..1. */
  glow: number;
  /** Opacity, 0..1. */
  alpha: number;
}

export interface SpriteOptions {
  glow?: number;
  alpha?: number;
  flipX?: boolean;
  /** Multiply every material colour by this factor (0..1). */
  tint?: number;
  /** Optional per-row vertical offset, used for squash and stretch. */
  rowOffset?: (rowIndex: number) => number;
}

/**
 * Converts a sprite into a list of glyph instances.
 *
 * Each visible character becomes one instance, which lets sprites move on a
 * sub-cell (smooth) basis while the rest of the world stays on the grid.
 */
export function pushSprite(
  out: SpriteInstance[],
  sprite: Sprite,
  x: number,
  y: number,
  options: SpriteOptions = {},
): void {
  const glow = options.glow ?? 0;
  const alpha = options.alpha ?? 1;
  const flip = options.flipX === true;
  for (let r = 0; r < sprite.rows.length; r++) {
    const row = sprite.rows[r];
    const rowY = y + r + (options.rowOffset ? options.rowOffset(r) : 0);
    for (let c = 0; c < row.length; c++) {
      // When flipped the glyph is taken from the mirrored column but is
      // written to the current one, which mirrors the whole sprite.
      const source = flip ? row.length - 1 - c : c;
      const material = sprite.materials[row.charAt(source)];
      if (!material) continue;
      out.push({
        x: x + c,
        y: rowY,
        w: 1,
        h: 1,
        glyph: material.glyph,
        fg: material.color,
        bg: 0,
        opaqueBg: false,
        glow,
        alpha,
      });
    }
  }
}

/**
 * Draws a sprite straight into the glyph buffer.
 *
 * Used by the head-less frame dump and by the tests - the GPU renderer draws
 * sprites as instances instead, so that they can move on a sub-cell basis.
 */
export function drawSpriteToGrid(
  grid: Grid,
  sprite: Sprite,
  x: number,
  y: number,
  flipX = false,
): void {
  for (let r = 0; r < sprite.rows.length; r++) {
    const row = sprite.rows[r];
    for (let c = 0; c < row.length; c++) {
      const index = flipX ? row.length - 1 - c : c;
      const material = sprite.materials[row.charAt(index)];
      if (!material) continue;
      grid.set(Math.round(x + index), Math.round(y + r), material.glyph, material.color);
    }
  }
}
