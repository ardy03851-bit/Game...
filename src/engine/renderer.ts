import { CELL_ASPECT, MIN_SCREEN_COLS, PALETTE_SIZE, SCREEN_ROWS } from '../core/constants';
import { buildAtlas } from './atlas';
import { Grid } from './grid';
import {
  createFramebuffer,
  createProgram,
  createTexture,
  FullscreenQuad,
  getContext,
  GL,
  ProgramInfo,
  resizeFramebuffer,
  Framebuffer,
} from './glutil';
import { packPalette } from './palette';
import { PROGRAMS } from './programs';

/** A single glyph placed on the sub-cell grid. */
export interface SpriteInstance {
  /** Top-left corner, in cells. */
  x: number;
  y: number;
  /** Size, in cells. */
  w: number;
  h: number;
  /** Atlas slot. */
  glyph: number;
  /** Foreground palette index. */
  fg: number;
  /** Background palette index (only used when `opaqueBg`). */
  bg: number;
  /** When true the cell is fully covered by its background colour. */
  opaqueBg: boolean;
  /** Emissive amount, 0..1. */
  glow: number;
  /** Opacity, 0..1. */
  alpha: number;
}

export interface PostParams {
  time: number;
  bloom: number;
  scanline: number;
  vignette: number;
  aberration: number;
  grain: number;
  barrel: number;
  flash: number;
  flashColor: [number, number, number];
  fade: number;
}

export const DEFAULT_POST: PostParams = {
  time: 0,
  bloom: 0.85,
  scanline: 0.45,
  vignette: 0.55,
  aberration: 0.0016,
  grain: 0.035,
  barrel: 0.035,
  flash: 0,
  flashColor: [1, 1, 1],
  fade: 1,
};

export interface Layout {
  cols: number;
  rows: number;
  /** Cell size in CSS pixels. */
  cellW: number;
  cellH: number;
  /** Drawing buffer size in device pixels. */
  deviceW: number;
  deviceH: number;
}

const FLOATS_PER_VERTEX = 12;

/** Device pixel ratio, safe to call outside of a browser. */
export function currentPixelRatio(): number {
  if (typeof window === 'undefined') return 1;
  return window.devicePixelRatio || 1;
}

/** Corner coordinates of the two triangles that make up a sprite quad. */
const QUAD_CORNERS: ReadonlyArray<readonly [number, number]> = [
  [0, 0],
  [1, 0],
  [0, 1],
  [1, 0],
  [1, 1],
  [0, 1],
];

export class Renderer {
  readonly canvas: HTMLCanvasElement;
  readonly gl: GL;
  readonly layout: Layout;

  private sceneProgram: ProgramInfo;
  private spriteProgram: ProgramInfo;
  private brightProgram: ProgramInfo;
  private blurProgram: ProgramInfo;
  private postProgram: ProgramInfo;
  private quad: FullscreenQuad;

  private gridTexture: WebGLTexture;
  private atlasTexture: WebGLTexture;
  private paletteTexture: WebGLTexture;

  private sceneBuffer: Framebuffer;
  private bloomA: Framebuffer;
  private bloomB: Framebuffer;

  private spriteBuffer: WebGLBuffer;
  private spriteData = new Float32Array(FLOATS_PER_VERTEX * 6 * 256);
  private spriteVertexCount = 0;
  private gridCols = 0;
  private gridRows = 0;
  private gridScratch = new Uint8Array(0);

  private atlasCellW = 8;
  private atlasCellH = 16;

  private contextLost = false;

  constructor(canvas: HTMLCanvasElement, context?: GL) {
    this.canvas = canvas;
    const gl = context ?? getContext(canvas);
    if (!gl) throw new Error('WebGL is not available in this browser');
    this.gl = gl;

    const scene = PROGRAMS.find((p) => p.name === 'scene')!;
    const sprite = PROGRAMS.find((p) => p.name === 'sprite')!;
    const bright = PROGRAMS.find((p) => p.name === 'bright')!;
    const blur = PROGRAMS.find((p) => p.name === 'blur')!;
    const post = PROGRAMS.find((p) => p.name === 'post')!;

    this.sceneProgram = createProgram(
      gl,
      scene.vertex,
      scene.fragment,
      scene.attributes,
      scene.uniforms,
    );
    this.spriteProgram = createProgram(
      gl,
      sprite.vertex,
      sprite.fragment,
      sprite.attributes,
      sprite.uniforms,
    );
    this.brightProgram = createProgram(
      gl,
      bright.vertex,
      bright.fragment,
      bright.attributes,
      bright.uniforms,
    );
    this.blurProgram = createProgram(
      gl,
      blur.vertex,
      blur.fragment,
      blur.attributes,
      blur.uniforms,
    );
    this.postProgram = createProgram(
      gl,
      post.vertex,
      post.fragment,
      post.attributes,
      post.uniforms,
    );

    this.quad = new FullscreenQuad(gl);

    this.gridTexture = createTexture(gl, {
      width: 1,
      height: 1,
      filter: gl.NEAREST,
    });
    this.atlasTexture = createTexture(gl, {
      width: 1,
      height: 1,
      filter: gl.LINEAR,
    });
    this.paletteTexture = createTexture(gl, {
      width: PALETTE_SIZE,
      height: 1,
      data: packPalette(),
      filter: gl.NEAREST,
    });

    this.sceneBuffer = createFramebuffer(gl, 1, 1);
    this.bloomA = createFramebuffer(gl, 1, 1);
    this.bloomB = createFramebuffer(gl, 1, 1);

    const spriteBuffer = gl.createBuffer();
    if (!spriteBuffer) throw new Error('Unable to create buffer');
    this.spriteBuffer = spriteBuffer;
    gl.bindBuffer(gl.ARRAY_BUFFER, spriteBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.spriteData.byteLength, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);

    this.layout = { cols: MIN_SCREEN_COLS, rows: SCREEN_ROWS, cellW: 8, cellH: 16, deviceW: 1, deviceH: 1 };

    canvas.addEventListener('webglcontextlost', (event) => {
      event.preventDefault();
      this.contextLost = true;
    });
    canvas.addEventListener('webglcontextrestored', () => {
      this.contextLost = false;
      this.resize(this.canvas.clientWidth, this.canvas.clientHeight, currentPixelRatio());
    });

    this.resize(canvas.clientWidth || 320, canvas.clientHeight || 240, currentPixelRatio());
  }

  /** Resizes the drawing buffer and rebuilds the atlas for the new cell size. */
  resize(cssWidth: number, cssHeight: number, devicePixelRatio: number): void {
    const gl = this.gl;
    const dpr = Math.min(Math.max(devicePixelRatio || 1, 1), 2);
    const w = Math.max(1, Math.floor(cssWidth));
    const h = Math.max(1, Math.floor(cssHeight));

    const rows = SCREEN_ROWS;
    const cellH = h / rows;
    const cols = Math.max(MIN_SCREEN_COLS, Math.round(w / (cellH * CELL_ASPECT)));
    const cellW = w / cols;

    const deviceW = Math.max(1, Math.floor(w * dpr));
    const deviceH = Math.max(1, Math.floor(h * dpr));

    if (this.canvas.width !== deviceW || this.canvas.height !== deviceH) {
      this.canvas.width = deviceW;
      this.canvas.height = deviceH;
    }
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;

    (this.layout as Layout).cols = cols;
    (this.layout as Layout).rows = rows;
    (this.layout as Layout).cellW = cellW;
    (this.layout as Layout).cellH = cellH;
    (this.layout as Layout).deviceW = deviceW;
    (this.layout as Layout).deviceH = deviceH;

    // The atlas is rebuilt so that one atlas texel maps onto one screen pixel.
    const atlas = buildAtlas(cellW * dpr, cellH * dpr);
    this.atlasCellW = atlas.cellW;
    this.atlasCellH = atlas.cellH;
    gl.bindTexture(gl.TEXTURE_2D, this.atlasTexture);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas.canvas);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindTexture(gl.TEXTURE_2D, null);

    resizeFramebuffer(gl, this.sceneBuffer, deviceW, deviceH);
    const bw = Math.max(1, Math.floor(deviceW / 4));
    const bh = Math.max(1, Math.floor(deviceH / 4));
    resizeFramebuffer(gl, this.bloomA, bw, bh);
    resizeFramebuffer(gl, this.bloomB, bw, bh);
  }

  /** Uploads the glyph buffer to the GPU. */
  uploadGrid(grid: Grid): void {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.gridTexture);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    if (grid.cols !== this.gridCols || grid.rows !== this.gridRows) {
      this.gridCols = grid.cols;
      this.gridRows = grid.rows;
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        grid.cols,
        grid.rows,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        null,
      );
    }
    gl.texSubImage2D(
      gl.TEXTURE_2D,
      0,
      0,
      0,
      grid.cols,
      grid.rows,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      unpackGrid(grid, this.gridScratch),
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindTexture(gl.TEXTURE_2D, null);
  }

  /** Draws the whole frame. */
  render(instances: SpriteInstance[], params: PostParams): void {
    if (this.contextLost) return;
    const gl = this.gl;
    const { cols, rows, deviceW, deviceH } = this.layout;

    // --- scene pass -------------------------------------------------
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneBuffer.framebuffer);
    gl.viewport(0, 0, deviceW, deviceH);
    gl.disable(gl.BLEND);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.useProgram(this.sceneProgram.program);
    this.bindTexture(this.sceneProgram, 'uGridTex', 0, this.gridTexture);
    this.bindTexture(this.sceneProgram, 'uAtlas', 1, this.atlasTexture);
    this.bindTexture(this.sceneProgram, 'uPalette', 2, this.paletteTexture);
    gl.uniform2f(this.sceneProgram.uniforms.uGridSize, cols, rows);
    gl.uniform2f(
      this.sceneProgram.uniforms.uAtlasCell,
      this.atlasCellW,
      this.atlasCellH,
    );
    gl.uniform1f(this.sceneProgram.uniforms.uTime, params.time);
    this.quad.draw();

    // --- sprite pass ------------------------------------------------
    if (instances.length > 0) {
      this.uploadInstances(instances);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(this.spriteProgram.program);
      this.bindTexture(this.spriteProgram, 'uAtlas', 0, this.atlasTexture);
      this.bindTexture(this.spriteProgram, 'uPalette', 1, this.paletteTexture);
      gl.uniform2f(this.spriteProgram.uniforms.uResolution, deviceW, deviceH);
      gl.uniform2f(this.spriteProgram.uniforms.uGridSize, cols, rows);
      gl.uniform2f(this.spriteProgram.uniforms.uAtlasCell, this.atlasCellW, this.atlasCellH);
      this.drawInstances();
      gl.disable(gl.BLEND);
    }

    // --- bloom ------------------------------------------------------
    gl.useProgram(this.brightProgram.program);
    this.bindTexture(this.brightProgram, 'uScene', 0, this.sceneBuffer.texture);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomA.framebuffer);
    gl.viewport(0, 0, this.bloomA.width, this.bloomA.height);
    // The bright pass runs at a quarter resolution: sample the corners of
    // the matching 4x4 block of the full resolution scene.
    gl.uniform2f(
      this.brightProgram.uniforms.uTexel,
      1 / this.bloomA.width,
      1 / this.bloomA.height,
    );
    gl.uniform1f(this.brightProgram.uniforms.uThreshold, 0.58);
    this.quad.draw();

    gl.useProgram(this.blurProgram.program);
    this.bindTexture(this.blurProgram, 'uTex', 0, this.bloomA.texture);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomB.framebuffer);
    gl.viewport(0, 0, this.bloomB.width, this.bloomB.height);
    gl.uniform2f(this.blurProgram.uniforms.uDir, 1 / this.bloomA.width, 0);
    this.quad.draw();

    this.bindTexture(this.blurProgram, 'uTex', 0, this.bloomB.texture);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomA.framebuffer);
    gl.viewport(0, 0, this.bloomA.width, this.bloomA.height);
    gl.uniform2f(this.blurProgram.uniforms.uDir, 0, 1 / this.bloomB.height);
    this.quad.draw();

    // --- final composite --------------------------------------------
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, deviceW, deviceH);
    gl.useProgram(this.postProgram.program);
    this.bindTexture(this.postProgram, 'uScene', 0, this.sceneBuffer.texture);
    this.bindTexture(this.postProgram, 'uBloom', 1, this.bloomA.texture);
    gl.uniform2f(this.postProgram.uniforms.uResolution, deviceW, deviceH);
    gl.uniform1f(this.postProgram.uniforms.uTime, params.time);
    gl.uniform1f(this.postProgram.uniforms.uBloomStrength, params.bloom);
    gl.uniform1f(this.postProgram.uniforms.uScanline, params.scanline);
    gl.uniform1f(this.postProgram.uniforms.uVignette, params.vignette);
    gl.uniform1f(this.postProgram.uniforms.uAberration, params.aberration);
    gl.uniform1f(this.postProgram.uniforms.uGrain, params.grain);
    gl.uniform1f(this.postProgram.uniforms.uBarrel, params.barrel);
    gl.uniform1f(this.postProgram.uniforms.uFlash, params.flash);
    gl.uniform1f(this.postProgram.uniforms.uFade, params.fade);
    gl.uniform3f(
      this.postProgram.uniforms.uFlashColor,
      params.flashColor[0],
      params.flashColor[1],
      params.flashColor[2],
    );
    this.quad.draw();
  }

  private bindTexture(program: ProgramInfo, name: string, unit: number, texture: WebGLTexture): void {
    const gl = this.gl;
    const location = program.uniforms[name];
    if (!location) return;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.uniform1i(location, unit);
  }

  private uploadInstances(instances: SpriteInstance[]): void {
    const gl = this.gl;
    const needed = instances.length * FLOATS_PER_VERTEX * 6;
    if (needed > this.spriteData.length) {
      let size = this.spriteData.length || FLOATS_PER_VERTEX * 6 * 256;
      while (size < needed) size *= 2;
      this.spriteData = new Float32Array(size);
    }
    const data = this.spriteData;
    let o = 0;
    for (let i = 0; i < instances.length; i++) {
      const s = instances[i];
      for (let v = 0; v < 6; v++) {
        const corner = QUAD_CORNERS[v];
        data[o++] = s.x;
        data[o++] = s.y;
        data[o++] = s.w;
        data[o++] = s.h;
        data[o++] = corner[0];
        data[o++] = corner[1];
        data[o++] = s.glyph;
        data[o++] = s.fg;
        data[o++] = s.bg;
        data[o++] = s.opaqueBg ? 1 : 0;
        data[o++] = s.glow;
        data[o++] = s.alpha;
      }
    }
    this.spriteVertexCount = instances.length * 6;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.spriteBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, needed), gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
  }

  private drawInstances(): void {
    const gl = this.gl;
    const attribs = this.spriteProgram.attribs;
    if (this.spriteVertexCount === 0) return;

    gl.bindBuffer(gl.ARRAY_BUFFER, this.spriteBuffer);
    const stride = FLOATS_PER_VERTEX * 4;
    const setAttrib = (name: string, size: number, offset: number) => {
      const loc = attribs[name];
      if (loc === undefined || loc < 0) return;
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, offset);
    };
    setAttrib('aPos', 2, 0);
    setAttrib('aSize', 2, 8);
    setAttrib('aCorner', 2, 16);
    setAttrib('aMeta', 4, 24);
    setAttrib('aExtra', 2, 40);

    gl.drawArrays(gl.TRIANGLES, 0, this.spriteVertexCount);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
  }
}

/** Converts the packed glyph buffer into the RGBA byte layout the GPU wants. */
export function unpackGrid(grid: Grid, target?: Uint8Array): Uint8Array {
  const out = target && target.length === grid.cols * grid.rows * 4 ? target : new Uint8Array(grid.cols * grid.rows * 4);
  const src = grid.data;
  for (let i = 0, o = 0; i < src.length; i++) {
    const v = src[i];
    out[o++] = v & 255;
    out[o++] = (v >>> 8) & 255;
    out[o++] = (v >>> 16) & 255;
    out[o++] = (v >>> 24) & 255;
  }
  return out;
}
