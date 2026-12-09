import { describe, expect, it } from 'vitest';
import { GROUND_ROW, SCREEN_ROWS, WORLD_SEED } from '../src/core/constants';
import { Grid } from '../src/engine/grid';
import { pushSprite, type SpriteInstance } from '../src/engine/instances';
import { C } from '../src/engine/palette';
import { PLAYER_IDLE, asciiGlyph } from '../src/engine/sprites';
import { createBackground } from '../src/game/background';
import { Camera } from '../src/game/camera';
import { composeScene } from '../src/game/scene';
import { createWorld, spawnPoint } from '../src/game/world';

function buildScene(cols = 120) {
  const world = createWorld(WORLD_SEED);
  const background = createBackground(WORLD_SEED);
  const grid = new Grid(cols, SCREEN_ROWS);
  const camera = new Camera();
  const spawn = spawnPoint();
  camera.snapTo(spawn.x, spawn.y, cols, SCREEN_ROWS, world);
  composeScene(grid, world, camera, background);
  return { grid, camera, world, background };
}

describe('scene composition', () => {
  it('paints the sky and the ground', () => {
    const { grid, camera } = buildScene();
    // The top of the screen is sky, the bottom is underground.
    expect(grid.getBg(0, 0)).toBe(C.NIGHT);
    const groundRow = GROUND_ROW - Math.floor(camera.y);
    expect(grid.getBg(0, groundRow)).toBe(C.DEEPSEA);
    expect(grid.getGlyph(0, groundRow)).toBe(asciiGlyph('#'));
    // Below the surface the ground gets darker.
    expect(grid.getBg(0, groundRow + 8)).toBe(C.VOID);
  });

  it('draws the background layers', () => {
    const { grid } = buildScene();
    let painted = 0;
    for (let y = 0; y < SCREEN_ROWS; y++) {
      for (let x = 0; x < grid.cols; x++) {
        if (grid.getGlyph(x, y) !== 0) painted++;
      }
    }
    expect(painted).toBeGreaterThan(50);
  });

  it('is deterministic', () => {
    const a = buildScene();
    const b = buildScene();
    expect(Array.from(a.grid.data)).toEqual(Array.from(b.grid.data));
  });

  it('scrolls the world when the camera moves', () => {
    const { grid, camera } = buildScene();
    const before = grid.getGlyph(0, 10);
    camera.x += 30;
    const world = createWorld(WORLD_SEED);
    const background = createBackground(WORLD_SEED);
    const grid2 = new Grid(grid.cols, grid.rows);
    composeScene(grid2, world, camera, background);
    expect(Array.from(grid2.data)).not.toEqual(Array.from(grid.data));
    expect(before).toBeDefined();
  });
});

describe('sprites', () => {
  const visibleChars = PLAYER_IDLE.rows.join('').replace(/ /g, '').length;

  it('creates one instance per visible character', () => {
    const out: SpriteInstance[] = [];
    pushSprite(out, PLAYER_IDLE, 10, 20);
    expect(out.length).toBe(visibleChars);
    // The first row starts with a space, so the first glyph is one column in.
    expect(out[0].x).toBe(11);
    expect(out[0].y).toBe(20);
    for (const instance of out) {
      expect(instance.x).toBeGreaterThanOrEqual(10);
      expect(instance.x).toBeLessThan(10 + PLAYER_IDLE.width);
      expect(instance.y).toBeGreaterThanOrEqual(20);
      expect(instance.y).toBeLessThan(20 + PLAYER_IDLE.height);
    }
  });

  it('mirrors the sprite when flipped', () => {
    const out: SpriteInstance[] = [];
    pushSprite(out, PLAYER_IDLE, 10, 20, { flipX: true });

    // Every flipped glyph shows the material of the mirrored column.
    for (const instance of out) {
      const column = instance.x - 10;
      const sourceColumn = PLAYER_IDLE.width - 1 - column;
      const row = instance.y - 20;
      const ch = PLAYER_IDLE.rows[row].charAt(sourceColumn);
      const material = PLAYER_IDLE.materials[ch];
      expect(material).toBeDefined();
      expect(instance.glyph).toBe(material?.glyph);
    }
  });

  it('honours the per row offset', () => {
    const out: SpriteInstance[] = [];
    pushSprite(out, PLAYER_IDLE, 0, 0, { rowOffset: (row) => (row === 0 ? 0.5 : 0) });
    const top = out.filter((i) => i.y === 0.5);
    expect(top.length).toBeGreaterThan(0);
    expect(top.every((i) => i.y === 0.5)).toBe(true);
  });
});
