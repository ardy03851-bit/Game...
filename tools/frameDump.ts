/**
 * Head-less frame dump.
 *
 * Renders the game scene into the glyph buffer and prints it as text so the
 * composition can be inspected (and regression tested) without a GPU.
 *
 *   npm run dump
 */
import { SCREEN_ROWS, WORLD_SEED } from '../src/core/constants';
import { Grid } from '../src/engine/grid';
import { drawSpriteToGrid } from '../src/engine/instances';
import { PLAYER_IDLE } from '../src/engine/sprites';
import { createBackground } from '../src/game/background';
import { drawHud } from '../src/game/hud';
import { Camera } from '../src/game/camera';
import { Player } from '../src/game/player';
import { composeScene } from '../src/game/scene';
import { createWorld, spawnPoint } from '../src/game/world';

const COLS = Number(process.argv[2] ?? 120);

function glyphToChar(glyph: number): string {
  if (glyph === 0) return ' ';
  if (glyph < 95) return String.fromCharCode(glyph + 32);
  const extras = '█▓▒░─│╱╲·•◢';
  return extras[glyph - 128] ?? '?';
}

export function renderFrame(playerX: number): string {
  const world = createWorld(WORLD_SEED);
  const background = createBackground(WORLD_SEED);
  const grid = new Grid(COLS, SCREEN_ROWS);

  const player = new Player();
  const spawn = spawnPoint();
  player.reset(playerX, spawn.y);

  const camera = new Camera();
  camera.snapTo(player.x, player.y, COLS, SCREEN_ROWS);

  composeScene(grid, world, camera, background);
  drawHud(grid, {
    score: 1200,
    distance: 104,
    motes: 3,
    motesTotal: 24,
    elapsed: 20,
    started: true,
  });
  const screenX = player.x - camera.x;
  const screenY = player.y - camera.y;
  drawSpriteToGrid(
    grid,
    PLAYER_IDLE,
    screenX - PLAYER_IDLE.width / 2,
    screenY - PLAYER_IDLE.height,
  );

  const lines: string[] = [];
  for (let y = 0; y < grid.rows; y++) {
    let line = '';
    for (let x = 0; x < grid.cols; x++) line += glyphToChar(grid.getGlyph(x, y));
    lines.push(line.replace(/\s+$/, ''));
  }
  return lines.join('\n');
}

const frame = renderFrame(Number(process.argv[3] ?? 120));
console.log(frame);
console.log('');
console.log(`columns ${COLS} | player at x=${process.argv[3] ?? 120}`);
