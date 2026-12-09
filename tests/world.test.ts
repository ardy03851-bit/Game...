import { describe, expect, it } from 'vitest';
import { GROUND_ROW, WORLD_COLS, WORLD_ROWS } from '../src/core/constants';
import { createWorld, isSolid, TILE_GROUND, TILE_PLATFORM } from '../src/game/world';

describe('world', () => {
  it('has a flat, solid smash area', () => {
    const world = createWorld(42);
    for (let x = 0; x < WORLD_COLS; x += 7) {
      expect(world.tiles[GROUND_ROW * WORLD_COLS + x]).toBe(TILE_GROUND);
      expect(isSolid(world, x, GROUND_ROW)).toBe(true);
      // The surface is flat: the row above the ground is always empty.
      expect(isSolid(world, x, GROUND_ROW - 1)).toBe(false);
    }
  });

  it('is deterministic for a given seed', () => {
    const a = createWorld(99);
    const b = createWorld(99);
    const c = createWorld(100);
    expect(Array.from(a.tiles)).toEqual(Array.from(b.tiles));
    expect(Array.from(a.tiles)).not.toEqual(Array.from(c.tiles));
  });

  it('places platforms above the ground', () => {
    const world = createWorld(7);
    let platforms = 0;
    for (let y = 0; y < GROUND_ROW; y++) {
      for (let x = 0; x < WORLD_COLS; x++) {
        if (world.tiles[y * WORLD_COLS + x] === TILE_PLATFORM) platforms++;
      }
    }
    expect(platforms).toBeGreaterThan(50);
  });

  it('keeps every platform within jump reach of the ground', () => {
    const world = createWorld(7);
    for (let y = 0; y < GROUND_ROW; y++) {
      for (let x = 0; x < WORLD_COLS; x++) {
        if (world.tiles[y * WORLD_COLS + x] !== TILE_PLATFORM) continue;
        // A jump reaches about six cells above the floor.
        expect(GROUND_ROW - y).toBeLessThanOrEqual(6);
      }
    }
  });

  it('treats out of bounds as solid', () => {
    const world = createWorld(1);
    expect(isSolid(world, -1, 10)).toBe(true);
    expect(isSolid(world, WORLD_COLS, 10)).toBe(true);
    expect(isSolid(world, 10, WORLD_ROWS)).toBe(true);
    expect(isSolid(world, 10, -1)).toBe(false);
  });
});
