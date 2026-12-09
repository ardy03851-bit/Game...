import { GAME_TITLE } from '../core/constants';
import { Grid } from '../engine/grid';
import { C } from '../engine/palette';

export interface HudState {
  score: number;
  distance: number;
  motes: number;
  motesTotal: number;
  /** Seconds since the game started, used for the intro hint. */
  elapsed: number;
  /** True once the player has moved for the first time. */
  started: boolean;
}

function pad(value: number, length: number): string {
  return String(Math.max(0, Math.floor(value))).padStart(length, '0');
}

/**
 * Draws the heads-up display into the glyph buffer.
 *
 * Row 0 becomes a dark status bar so the text always stays readable,
 * whatever the background is doing.
 */
export function drawHud(grid: Grid, state: HudState): void {
  // Status bar.
  grid.fillRow(0, 0, 0, C.VOID);

  grid.drawText(2, 0, GAME_TITLE, C.MINT, C.VOID, 0.55);
  grid.drawText(2 + GAME_TITLE.length + 1, 0, '/', C.SLATE, C.VOID);

  const right = grid.cols - 2;
  const distance = `DIST ${pad(state.distance, 4)}`;
  const motes = `MOTES ${pad(state.motes, 2)}/${pad(state.motesTotal, 2)}`;
  const score = `SCORE ${pad(state.score, 6)}`;

  grid.drawTextRight(right, 0, motes, C.GOLD, C.VOID, 0.25);
  grid.drawTextRight(right - motes.length - 2, 0, distance, C.FOG, C.VOID);
  grid.drawTextRight(right - motes.length - 2 - distance.length - 2, 0, score, C.PALE, C.VOID);

  // Intro hint, fades away once the player starts moving.
  if (!state.started && state.elapsed < 12) {
    const blink = Math.floor(state.elapsed * 2) % 2 === 0;
    const message = 'MOVE: A D / ARROWS      JUMP: SPACE      SPRINT: SHIFT';
    const width = message.length + 2;
    const x = Math.round((grid.cols - width) / 2);
    const y = grid.rows - 4;
    grid.fillRect(x, y, width, 3, 0, 0, C.INK);
    grid.drawText(x + 1, y + 1, message, blink ? C.PALE : C.FOG, C.INK);
  }
}
