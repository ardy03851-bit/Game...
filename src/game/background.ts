import { Rng } from '../core/rng';
import { C } from '../engine/palette';
import { asciiGlyph } from '../engine/sprites';

export interface BgLayer {
  cols: number;
  rows: number;
  /** Packed cells: glyph | fg << 8. */
  data: Uint32Array;
  /** How much slower the layer scrolls compared to the world. */
  parallax: number;
  /** Vertical parallax factor. */
  parallaxY: number;
  /** Screen row where layer row 0 is drawn. */
  originY: number;
  /** Horizontal offset applied to the layer. */
  offsetX: number;
  /** Drawn in front of the terrain instead of behind it. */
  foreground?: boolean;
  /** Optional per-frame update (used for twinkling stars). */
  update?: (layer: BgLayer, time: number) => void;
}

const LAYER_ROWS = 52;

function makeLayer(cols: number, parallax: number, parallaxY: number, originY: number): BgLayer {
  return {
    cols,
    rows: LAYER_ROWS,
    data: new Uint32Array(cols * LAYER_ROWS),
    parallax,
    parallaxY,
    originY,
    offsetX: 0,
  };
}

function put(layer: BgLayer, x: number, y: number, glyph: number, fg: number): void {
  if (x < 0 || y < 0 || x >= layer.cols || y >= layer.rows) return;
  layer.data[y * layer.cols + x] = (glyph & 255) | ((fg & 255) << 8);
}

/** Sparse stars far behind everything else. */
export function buildStarLayer(seed: number): BgLayer {
  const layer = makeLayer(360, 0.04, 0.02, -2);
  const rng = new Rng(seed);
  const count = Math.floor(layer.cols * 1.6);
  for (let i = 0; i < count; i++) {
    const x = rng.int(0, layer.cols - 1);
    const y = rng.int(0, layer.rows - 1);
    const color = rng.chance(0.18) ? C.WHITE : rng.chance(0.5) ? C.PALE : C.FOG;
    put(layer, x, y, asciiGlyph(rng.chance(0.3) ? '*' : '.'), color);
  }
  layer.update = (l, time) => {
    // Slow twinkle: every few seconds a handful of stars change brightness.
    const phase = Math.floor(time * 2.5);
    for (let i = 0; i < l.cols; i += 37) {
      const y = (i * 13 + phase * 7) % l.rows;
      const x = (i * 29 + phase * 3) % l.cols;
      const v = l.data[y * l.cols + x];
      if (!v) continue;
      const glyph = v & 255;
      const fg = (v >>> 8) & 255;
      const next = ((i + phase) % 3 === 0) ? C.WHITE : fg === C.WHITE ? C.PALE : C.WHITE;
      put(l, x, y, glyph, next);
    }
  };
  return layer;
}

/** Distant ridges, the slowest moving layer. */
export function buildRidgeLayer(seed: number): BgLayer {
  const layer = makeLayer(560, 0.12, 0.08, -8);
  const rng = new Rng(seed);
  const heights = new Float32Array(layer.cols);
  let h = 30;
  for (let x = 0; x < layer.cols; x++) {
    h += (rng.next() - 0.5) * 0.9;
    if (h < 22) h = 22;
    if (h > 36) h = 36;
    heights[x] = h;
  }
  for (let x = 0; x < layer.cols; x++) {
    const top = Math.floor(heights[x]);
    const prev = x > 0 ? heights[x - 1] : heights[x];
    const surface = heights[x] < prev ? '/' : heights[x] > prev ? '\\' : '^';
    for (let y = top; y < layer.rows; y++) {
      const depth = y - top;
      const glyph = depth === 0 ? asciiGlyph(surface) : depth < 3 ? asciiGlyph('-') : 0;
      if (glyph === 0) continue;
      const color = depth === 0 ? C.INDIGO : depth < 3 ? C.SLATE : C.DEEP;
      put(layer, x, y, glyph, color);
    }
  }
  return layer;
}

/** Mid distance silhouettes of towers and blocks. */
export function buildCityLayer(seed: number): BgLayer {
  const layer = makeLayer(460, 0.3, 0.14, -14);
  const rng = new Rng(seed);
  let x = 6;
  while (x < layer.cols - 10) {
    const w = rng.int(8, 22);
    const h = rng.int(10, 30);
    const top = layer.rows - 12 - h;
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const edge = i === 0 || i === w - 1 || j === 0;
        if (!edge && j < h - 1) continue;
        put(layer, x + i, top + j, asciiGlyph('#'), edge ? C.SLATE : C.DEEP);
      }
    }
    // Windows.
    for (let j = 3; j < h - 2; j += 4) {
      for (let i = 2; i < w - 2; i += 4) {
        if (!rng.chance(0.55)) continue;
        put(layer, x + i, top + j, asciiGlyph(':'), C.AMBER);
      }
    }
    // Antenna.
    if (rng.chance(0.4)) {
      const ax = x + Math.floor(w / 2);
      for (let j = 1; j < top; j++) put(layer, ax, j, asciiGlyph('|'), C.SLATE);
      put(layer, ax, top - 1, asciiGlyph('*'), C.CRIMSON);
    }
    x += w + rng.int(2, 9);
  }
  return layer;
}

/** Near pillars and arches. */
export function buildPillarLayer(seed: number): BgLayer {
  const layer = makeLayer(380, 0.55, 0.3, -20);
  const rng = new Rng(seed);
  let x = 4;
  while (x < layer.cols - 16) {
    const w = rng.int(6, 12);
    const h = rng.int(16, 34);
    const top = layer.rows - 10 - h;
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const edge = i === 0 || i === w - 1 || j === 0;
        if (!edge) continue;
        put(layer, x + i, top + j, asciiGlyph('|'), j === 0 ? C.STEEL : C.DEEP);
      }
    }
    // Cross braces.
    for (let j = 4; j < h - 2; j += 9) {
      for (let i = 0; i < w; i++) put(layer, x + i, top + j, asciiGlyph('-'), C.DEEP);
    }
    x += w + rng.int(10, 26);
  }
  return layer;
}

/**
 * Dark shapes at the very bottom of the screen.  They scroll faster than the
 * world, which gives the ground a sense of speed, and they are drawn in front
 * of the terrain.
 */
export function buildForegroundLayer(seed: number): BgLayer {
  const layer = makeLayer(300, 1.35, 0.5, 14);
  const rng = new Rng(seed);
  for (let x = 0; x < layer.cols; x++) {
    if (!rng.chance(0.35)) continue;
    const h = rng.int(1, 3);
    for (let y = 0; y < h; y++) {
      const glyph = y === h - 1 ? asciiGlyph('^') : asciiGlyph('|');
      put(layer, x, layer.rows - 1 - y, glyph, y === h - 1 ? C.INK : C.VOID);
    }
  }
  layer.foreground = true;
  return layer;
}

export interface Background {
  layers: BgLayer[];
}

export function createBackground(seed: number): Background {
  return {
    layers: [
      buildStarLayer(seed ^ 0x11),
      buildRidgeLayer(seed ^ 0x22),
      buildCityLayer(seed ^ 0x33),
      buildPillarLayer(seed ^ 0x44),
      buildForegroundLayer(seed ^ 0x55),
    ],
  };
}

export function updateBackground(background: Background, time: number): void {
  for (const layer of background.layers) {
    if (layer.update) layer.update(layer, time);
  }
}
