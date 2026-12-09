import { GROUND_ROW, WORLD_COLS, WORLD_ROWS } from '../core/constants';
import { Rng } from '../core/rng';

export const TILE_EMPTY = 0;
export const TILE_GROUND = 1;
export const TILE_PLATFORM = 2;

export interface World {
  cols: number;
  rows: number;
  tiles: Uint8Array;
  seed: number;
}

/**
 * Builds the world.
 *
 * The base of the level is one long, flat "smash" area - a wide plateau that
 * can be sprinted across without interruption.  Platforms float above it so
 * jumping has a purpose.
 */
export function createWorld(seed: number): World {
  const tiles = new Uint8Array(WORLD_COLS * WORLD_ROWS);
  const rng = new Rng(seed);

  // Solid ground from GROUND_ROW downwards.
  for (let y = GROUND_ROW; y < WORLD_ROWS; y++) {
    const row = y * WORLD_COLS;
    for (let x = 0; x < WORLD_COLS; x++) tiles[row + x] = TILE_GROUND;
  }

  // Floating platforms.
  let x = 34;
  while (x < WORLD_COLS - 40) {
    const width = rng.int(5, 13);
    const height = rng.chance(0.25) ? 2 : 1;
    const lift = rng.int(3, 6); // rows above the ground surface
    const y = GROUND_ROW - lift;
    for (let j = 0; j < height; j++) {
      for (let i = 0; i < width; i++) {
        tiles[(y + j) * WORLD_COLS + (x + i)] = TILE_PLATFORM;
      }
    }
    x += width + rng.int(16, 34);
  }

  return { cols: WORLD_COLS, rows: WORLD_ROWS, tiles, seed };
}

/** Tile id at a world position. */
export function tileAt(world: World, x: number, y: number): number {
  if (y < 0) return TILE_EMPTY;
  if (y >= world.rows) return TILE_GROUND; // bedrock
  if (x < 0 || x >= world.cols) return TILE_GROUND; // invisible walls
  return world.tiles[y * world.cols + x];
}

/** True when the tile blocks movement. */
export function isSolid(world: World, x: number, y: number): boolean {
  return tileAt(world, x, y) !== TILE_EMPTY;
}

/** True when the tile is a standable platform (not the ground mass). */
export function isPlatform(world: World, x: number, y: number): boolean {
  return tileAt(world, x, y) === TILE_PLATFORM;
}

/** Where the player starts. */
export function spawnPoint(): { x: number; y: number } {
  return { x: 16, y: GROUND_ROW };
}
