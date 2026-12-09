import { GROUND_ROW } from '../core/constants';
import { clamp, hash2 } from '../core/math';
import { Grid } from '../engine/grid';
import { C } from '../engine/palette';
import { asciiGlyph } from '../engine/sprites';
import type { Background, BgLayer } from './background';
import type { Camera } from './camera';
import { tileAt, TILE_PLATFORM } from './world';
import type { World } from './world';

/** Vertical sky gradient, from the top of the world down to the horizon. */
const SKY_RAMP = [C.VOID, C.INK, C.NIGHT, C.DEEP, C.DEEP, C.STEEL, C.NAVY, C.OCEAN];

function skyColor(worldRow: number): number {
  const t = clamp(worldRow / GROUND_ROW, 0, 1);
  const idx = Math.min(SKY_RAMP.length - 1, Math.floor(t * SKY_RAMP.length));
  return SKY_RAMP[idx];
}

/**
 * Renders the world into the glyph buffer.
 *
 * This is a pure function of the world, the camera and the background, which
 * keeps it testable and lets the same code power the head-less frame dump.
 */
export function composeScene(
  grid: Grid,
  world: World,
  camera: Camera,
  background: Background,
): void {
  const camX = camera.x + camera.shakeX;
  const camY = camera.y + camera.shakeY;
  const left = Math.floor(camX);
  const top = Math.floor(camY);

  // 1. Sky gradient.
  for (let sy = 0; sy < grid.rows; sy++) {
    grid.fillRow(sy, 0, 0, skyColor(top + sy));
  }

  // 2. Parallax layers behind the world.
  for (const layer of background.layers) {
    if (layer.foreground) continue;
    drawLayer(grid, layer, camX, camY);
  }

  // 3. Terrain.
  drawTerrain(grid, world, left, top);

  // 4. Foreground layers, drawn on top of the terrain.
  for (const layer of background.layers) {
    if (!layer.foreground) continue;
    drawLayer(grid, layer, camX, camY);
  }
}

function drawLayer(grid: Grid, layer: BgLayer, camX: number, camY: number): void {
  const ox = Math.floor(camX * layer.parallax + layer.offsetX);
  const oy = Math.floor(camY * layer.parallaxY) + layer.originY;
  for (let sy = 0; sy < grid.rows; sy++) {
    const ly = sy + oy;
    if (ly < 0 || ly >= layer.rows) continue;
    const rowBase = ly * layer.cols;
    for (let sx = 0; sx < grid.cols; sx++) {
      const lx = sx + ox;
      if (lx < 0 || lx >= layer.cols) continue;
      const v = layer.data[rowBase + lx];
      const glyph = v & 255;
      if (glyph === 0) continue;
      grid.setGlyph(sx, sy, glyph);
      grid.setFg(sx, sy, (v >>> 8) & 255);
    }
  }
}

function drawTerrain(grid: Grid, world: World, left: number, top: number): void {
  const surfaceGlyph = asciiGlyph('#');
  const fillGlyph = asciiGlyph('=');
  const textureGlyph = asciiGlyph(':');
  const textureGlyph2 = asciiGlyph('.');

  for (let sy = 0; sy < grid.rows; sy++) {
    const wy = top + sy;
    for (let sx = 0; sx < grid.cols; sx++) {
      const wx = left + sx;
      // Outside of the world there is nothing to draw (the walls are only
      // there for the collision system).
      if (wx < 0 || wx >= world.cols) continue;
      const tile = tileAt(world, wx, wy);
      if (tile === 0) continue;

      const above = tileAt(world, wx, wy - 1);
      const isSurface = above === 0;

      if (tile === TILE_PLATFORM) {
        if (isSurface) {
          grid.set(sx, sy, surfaceGlyph, C.MINT, C.DEEPSEA);
        } else {
          grid.set(sx, sy, fillGlyph, C.LEAF, C.DEEPSEA);
        }
        continue;
      }

      // Ground mass.
      const depth = wy - GROUND_ROW;
      if (isSurface) {
        grid.set(sx, sy, surfaceGlyph, C.PALE, C.DEEPSEA);
      } else if (depth === 1) {
        grid.set(sx, sy, fillGlyph, C.FOREST, C.DEEPSEA);
      } else if (depth === 2) {
        // Sparse speckling keeps the underground from looking like a wall of
        // noise while still reading as textured ground.
        const n = hash2(wx, wy, 7);
        if (n < 0.22) grid.set(sx, sy, textureGlyph, C.FOREST, C.DEEPSEA);
        else grid.set(sx, sy, 0, 0, C.DEEPSEA);
      } else if (depth < 6) {
        const n = hash2(wx, wy, 19);
        if (n < 0.16) grid.set(sx, sy, textureGlyph2, C.ABYSS, C.ABYSS);
        else grid.set(sx, sy, 0, 0, C.ABYSS);
      } else {
        grid.set(sx, sy, 0, 0, C.VOID);
      }
    }
  }
}
