import { beforeAll, describe, expect, it } from 'vitest';
import { GLYPH_BLOCK_FULL } from '../src/core/constants';
import { Game } from '../src/game/game';
import { installCanvasStub, makeCanvasStub, MockGL } from './helpers/mockWebGL';

beforeAll(() => {
  installCanvasStub();
});

function buildGame() {
  const gl = new MockGL();
  const canvas = makeCanvasStub(1024, 640);
  const game = new Game(canvas, gl as unknown as WebGLRenderingContext);
  return { gl, canvas, game };
}

/** The sprite geometry that was uploaded last (six vertices per sprite). */
function spriteVertices(gl: MockGL): Float32Array | null {
  for (let i = gl.bufferDataPayloads.length - 1; i >= 0; i--) {
    const payload = gl.bufferDataPayloads[i];
    if (payload instanceof Float32Array && payload.length >= 12) return payload;
  }
  return null;
}

describe('game', () => {
  it('starts on the ground without falling through the world', () => {
    const { game } = buildGame();
    for (let i = 0; i < 120; i++) game.step(1 / 120);
    expect(game.player.onGround).toBe(true);
    expect(game.player.y).toBeCloseTo(40, 3);
  });

  it('renders the player inside the screen', () => {
    const { gl, game } = buildGame();
    game.player.x = 300;
    game.camera.x = 250;
    game.camera.y = 12;
    game.render();

    const vertices = spriteVertices(gl);
    expect(vertices).not.toBeNull();
    const data = vertices!;

    // The player torso is drawn with the solid block glyph; find it and make
    // sure it is on screen.
    const layout = game.renderer.layout;
    let found = false;
    for (let i = 0; i < data.length; i += 12) {
      if (data[i + 6] !== GLYPH_BLOCK_FULL) continue;
      found = true;
      const x = data[i];
      const y = data[i + 1];
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(layout.cols);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThan(layout.rows);
    }
    expect(found).toBe(true);
  });

  it('keeps the player centred in the view while running', () => {
    const { game } = buildGame();
    game.player.x = 300;
    game.player.vx = 16;
    for (let i = 0; i < 240; i++) game.step(1 / 120);
    // The camera follows the player, so the player stays near the middle.
    const screenX = game.player.x - game.camera.x;
    const ratio = screenX / game.renderer.layout.cols;
    expect(ratio).toBeGreaterThan(0.2);
    expect(ratio).toBeLessThan(0.75);
  });

  it('scores distance and collects motes', () => {
    const { game } = buildGame();
    game.player.x = 400;
    game.player.y = 40;
    game.step(1 / 120);
    expect(game.distance).toBeGreaterThan(0);
    expect(game.score).toBeGreaterThan(0);
  });
});
