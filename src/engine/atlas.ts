import {
  ATLAS_COLS,
  ATLAS_ROWS,
  GLYPH_ASCII_BASE,
  GLYPH_BLOCK_3Q,
  GLYPH_BLOCK_BOTTOM_HALF,
  GLYPH_BLOCK_FULL,
  GLYPH_BLOCK_HALF,
  GLYPH_BLOCK_Q,
  GLYPH_CHECKER,
  GLYPH_DIAG,
  GLYPH_DITHER,
  GLYPH_DOT,
  GLYPH_FRAME,
  GLYPH_HLINE,
  GLYPH_TRIANGLE,
  GLYPH_VLINE,
} from '../core/constants';

export interface Atlas {
  canvas: HTMLCanvasElement;
  /** Size of one atlas cell, in device pixels. */
  cellW: number;
  cellH: number;
  cols: number;
  rows: number;
}

const FONT_STACK =
  '"Menlo","DejaVu Sans Mono","Consolas","Liberation Mono","Roboto Mono","Courier New",monospace';

/**
 * Builds the glyph atlas.
 *
 * The atlas is a 16x16 grid of cells rendered with a monospace font plus a
 * handful of procedurally drawn blocks.  It is rebuilt whenever the on-screen
 * cell size changes so that every atlas texel maps 1:1 onto a screen pixel -
 * no filtering artefacts, no bleeding between neighbouring glyphs.
 */
export function buildAtlas(cellW: number, cellH: number): Atlas {
  const cw = Math.max(3, Math.round(cellW));
  const ch = Math.max(6, Math.round(cellH));

  const canvas = document.createElement('canvas');
  canvas.width = cw * ATLAS_COLS;
  canvas.height = ch * ATLAS_ROWS;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas context unavailable');
  ctx.imageSmoothingEnabled = true;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Pick a font size that makes the monospace advance fit the cell nicely.
  let size = ch * 0.78;
  ctx.font = `${size}px ${FONT_STACK}`;
  const advance = ctx.measureText('M').width || size * 0.6;
  const target = cw * 0.88;
  if (advance > target) size *= target / advance;
  else if (advance < target * 0.72) size *= (target * 0.78) / advance;
  const fontPx = Math.max(6, size);

  ctx.font = `${fontPx}px ${FONT_STACK}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#fff';

  const asciiCount = 95; // printable ASCII 32..126
  for (let i = 0; i < asciiCount; i++) {
    const slot = i;
    const col = slot % ATLAS_COLS;
    const row = Math.floor(slot / ATLAS_COLS);
    const ch2 = String.fromCharCode(GLYPH_ASCII_BASE + i);
    if (ch2 === ' ') continue;
    ctx.fillText(ch2, col * cw + cw / 2, row * ch + ch * 0.79);
  }

  drawProcedural(ctx, cw, ch);

  return { canvas, cellW: cw, cellH: ch, cols: ATLAS_COLS, rows: ATLAS_ROWS };
}

function proc(
  ctx: CanvasRenderingContext2D,
  slot: number,
  cw: number,
  ch: number,
  draw: (ctx: CanvasRenderingContext2D, x: number, y: number) => void,
): void {
  const col = slot % ATLAS_COLS;
  const row = Math.floor(slot / ATLAS_COLS);
  ctx.save();
  ctx.translate(col * cw, row * ch);
  ctx.beginPath();
  ctx.rect(0, 0, cw, ch);
  ctx.clip();
  draw(ctx, cw, ch);
  ctx.restore();
}

function drawProcedural(ctx: CanvasRenderingContext2D, cw: number, ch: number): void {
  const fill = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => {
    ctx.fillRect(x, y, w, h);
  };

  proc(ctx, GLYPH_BLOCK_FULL, cw, ch, (c, w, h) => fill(c, 0, 0, w, h));

  proc(ctx, GLYPH_BLOCK_3Q, cw, ch, (c, w, h) => {
    fill(c, 0, 0, w, h);
    c.clearRect(Math.floor(w * 0.5), Math.floor(h * 0.5), w, h);
  });

  proc(ctx, GLYPH_BLOCK_HALF, cw, ch, (c, w, h) => fill(c, 0, 0, w, h * 0.5));

  proc(ctx, GLYPH_BLOCK_Q, cw, ch, (c, w, h) => fill(c, 0, 0, w * 0.5, h * 0.5));

  proc(ctx, GLYPH_BLOCK_BOTTOM_HALF, cw, ch, (c, w, h) => fill(c, 0, h * 0.5, w, h * 0.5));

  proc(ctx, GLYPH_HLINE, cw, ch, (c, w, h) => {
    const t = Math.max(1, Math.round(h * 0.12));
    fill(c, 0, (h - t) / 2, w, t);
  });

  proc(ctx, GLYPH_VLINE, cw, ch, (c, w, h) => {
    const t = Math.max(1, Math.round(w * 0.16));
    fill(c, (w - t) / 2, 0, t, h);
  });

  proc(ctx, GLYPH_DIAG, cw, ch, (c, w, h) => {
    const step = Math.max(2, Math.round(w * 0.25));
    c.save();
    c.translate(0, 0);
    for (let x = -h; x < w; x += step) {
      c.save();
      c.translate(x, 0);
      c.transform(1, 0, -1, 1, 0, 0);
      fill(c, 0, 0, Math.max(1, Math.round(w * 0.12)), h);
      c.restore();
    }
    c.restore();
  });

  proc(ctx, GLYPH_DOT, cw, ch, (c, w, h) => {
    const s = Math.max(1, Math.round(Math.min(w, h) * 0.32));
    fill(c, (w - s) / 2, (h - s) / 2, s, s);
  });

  proc(ctx, GLYPH_CHECKER, cw, ch, (c, w, h) => {
    const cells = 4;
    const cw2 = w / cells;
    const ch2 = h / cells;
    for (let y = 0; y < cells; y++) {
      for (let x = 0; x < cells; x++) {
        if ((x + y) % 2 === 0) fill(c, x * cw2, y * ch2, cw2, ch2);
      }
    }
  });

  proc(ctx, GLYPH_FRAME, cw, ch, (c, w, h) => {
    const t = Math.max(1, Math.round(Math.min(w, h) * 0.12));
    fill(c, 0, 0, w, t);
    fill(c, 0, h - t, w, t);
    fill(c, 0, 0, t, h);
    fill(c, w - t, 0, t, h);
  });

  proc(ctx, GLYPH_DITHER, cw, ch, (c, w, h) => {
    const cells = 4;
    const cw2 = w / cells;
    const ch2 = h / cells;
    for (let y = 0; y < cells; y++) {
      for (let x = 0; x < cells; x++) {
        if ((x * 3 + y * 5) % 4 < 2) fill(c, x * cw2, y * ch2, cw2, ch2);
      }
    }
  });

  proc(ctx, GLYPH_TRIANGLE, cw, ch, (c, w, h) => {
    for (let y = 0; y < h; y++) {
      const t = y / h;
      const half = (w / 2) * t;
      fill(c, Math.round(w / 2 - half), y, Math.max(1, Math.round(half * 2)), 1);
    }
  });
}
