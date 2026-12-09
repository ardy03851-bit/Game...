import { beforeAll, describe, expect, it } from 'vitest';
import { Grid } from '../src/engine/grid';
import { DEFAULT_POST, Renderer, type SpriteInstance } from '../src/engine/renderer';
import { installCanvasStub, makeCanvasStub, MockGL } from './helpers/mockWebGL';

beforeAll(() => {
  installCanvasStub();
});

function build(cols = 120, rows = 40) {
  const gl = new MockGL();
  const canvas = makeCanvasStub(1024, 640);
  const renderer = new Renderer(canvas, gl as unknown as WebGLRenderingContext);
  const grid = new Grid(cols, rows);
  return { gl, canvas, renderer, grid };
}

describe('renderer', () => {
  it('creates the GPU programs and textures', () => {
    const { gl } = build();
    expect(gl.count('createProgram')).toBe(5);
    expect(gl.count('createTexture')).toBeGreaterThanOrEqual(3);
    expect(gl.count('createFramebuffer')).toBe(3);
    expect(gl.count('createShader')).toBe(10);
  });

  it('computes a cell layout that matches the canvas', () => {
    const { renderer } = build();
    expect(renderer.layout.rows).toBe(40);
    expect(renderer.layout.cols).toBeGreaterThan(40);
    expect(renderer.layout.cellH).toBeCloseTo(640 / 40, 5);
    // Cells are half as wide as they are tall (terminal aspect ratio).
    expect(renderer.layout.cellW).toBeCloseTo(renderer.layout.cellH / 2, 5);
  });

  it('uploads the glyph buffer as an RGBA texture', () => {
    const { gl, renderer, grid } = build();
    grid.set(1, 1, 42, 7, 9, 200);
    renderer.uploadGrid(grid);
    const call = gl.lastCall('texSubImage2D');
    expect(call).toBeDefined();
    // texSubImage2D(target, level, xoffset, yoffset, width, height, ...)
    const args = call!.args as number[];
    expect(args[4]).toBe(grid.cols);
    expect(args[5]).toBe(grid.rows);
  });

  it('draws the scene, the sprites and the post pass', () => {
    const { gl, renderer, grid } = build();
    const sprite: SpriteInstance = {
      x: 10,
      y: 20,
      w: 1,
      h: 1,
      glyph: 12,
      fg: 3,
      bg: 0,
      opaqueBg: false,
      glow: 0.5,
      alpha: 1,
    };
    renderer.uploadGrid(grid);
    renderer.render([sprite], DEFAULT_POST);

    // One full screen quad for the scene, two for the bloom blur, one for
    // the bright pass and one for the final composite.
    const quads = gl.calls.filter(
      (c) => c.name === 'drawArrays' && c.args[0] === gl.TRIANGLE_STRIP,
    );
    expect(quads.length).toBe(5);
    // The sprite is drawn as two triangles.
    const triangles = gl.calls.filter(
      (c) => c.name === 'drawArrays' && c.args[0] === gl.TRIANGLES,
    );
    expect(triangles.length).toBe(1);
    expect(triangles[0].args[2]).toBe(6);
  });

  it('sets every uniform it declares', () => {
    const { gl, renderer, grid } = build();
    renderer.uploadGrid(grid);
    renderer.render([], DEFAULT_POST);
    for (const name of [
      'uGridSize',
      'uAtlasCell',
      'uResolution',
      'uBloomStrength',
      'uScanline',
      'uVignette',
      'uAberration',
      'uGrain',
      'uBarrel',
      'uFlash',
      'uFade',
      'uThreshold',
      'uTexel',
      'uDir',
    ]) {
      expect(gl.uniformsSet.has(name), name).toBe(true);
    }
  });

  it('resizes without throwing and rebuilds the atlas', () => {
    const { gl, renderer } = build();
    const before = gl.count('texImage2D');
    renderer.resize(640, 480, 2);
    expect(gl.count('texImage2D')).toBeGreaterThan(before);
    expect(renderer.layout.rows).toBe(40);
    expect(renderer.layout.cellW).toBeGreaterThan(0);
  });

  it('renders many sprites without exceeding the vertex buffer', () => {
    const { gl, renderer, grid } = build();
    const sprites: SpriteInstance[] = [];
    for (let i = 0; i < 500; i++) {
      sprites.push({
        x: i % 100,
        y: Math.floor(i / 100),
        w: 1,
        h: 1,
        glyph: i % 95,
        fg: i % 32,
        bg: 0,
        opaqueBg: false,
        glow: 0,
        alpha: 1,
      });
    }
    renderer.uploadGrid(grid);
    renderer.render(sprites, DEFAULT_POST);
    const triangles = gl.calls.filter(
      (c) => c.name === 'drawArrays' && c.args[0] === gl.TRIANGLES,
    );
    expect(triangles[0].args[2]).toBe(500 * 6);
  });
});
