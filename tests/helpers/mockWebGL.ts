/**
 * A minimal WebGL mock.
 *
 * The sandbox has no browser, so this mock is used to drive the renderer
 * through its whole code path (resize, grid upload, sprite upload, all the
 * render passes) and to assert that the expected GL calls happen.
 */

export interface GLCall {
  name: string;
  args: unknown[];
}

export class MockGL {
  // Constants used by the renderer.
  readonly VERTEX_SHADER = 0x8b31;
  readonly FRAGMENT_SHADER = 0x8b30;
  readonly COMPILE_STATUS = 0x8b81;
  readonly LINK_STATUS = 0x8b82;
  readonly TEXTURE_2D = 0x0de1;
  readonly RGBA = 0x1908;
  readonly UNSIGNED_BYTE = 0x1401;
  readonly NEAREST = 0x2600;
  readonly LINEAR = 0x2601;
  readonly CLAMP_TO_EDGE = 0x812f;
  readonly TEXTURE_MIN_FILTER = 0x2801;
  readonly TEXTURE_MAG_FILTER = 0x2800;
  readonly TEXTURE_WRAP_S = 0x2802;
  readonly TEXTURE_WRAP_T = 0x2803;
  readonly FRAMEBUFFER = 0x8d40;
  readonly COLOR_ATTACHMENT0 = 0x8ce0;
  readonly ARRAY_BUFFER = 0x8892;
  readonly STATIC_DRAW = 0x88e4;
  readonly DYNAMIC_DRAW = 0x88e8;
  readonly TRIANGLES = 0x0004;
  readonly TRIANGLE_STRIP = 0x0005;
  readonly UNPACK_ALIGNMENT = 0x0cf5;
  readonly UNPACK_FLIP_Y_WEBGL = 0x9240;
  readonly COLOR_BUFFER_BIT = 0x4000;
  readonly BLEND = 0x0be2;
  readonly ONE = 1;
  readonly ONE_MINUS_SRC_ALPHA = 0x0303;
  readonly TEXTURE0 = 0x84c0;

  readonly calls: GLCall[] = [];
  readonly uniformsSet = new Map<string, unknown>();
  readonly texturesCreated: number[] = [];
  /** Every bufferData payload, so tests can inspect the uploaded geometry. */
  readonly bufferDataPayloads: unknown[] = [];

  private handle = 1;
  private uniformNames = new Map<object, string>();

  record(name: string, ...args: unknown[]): void {
    this.calls.push({ name, args });
  }

  count(name: string): number {
    return this.calls.filter((c) => c.name === name).length;
  }

  lastCall(name: string): GLCall | undefined {
    for (let i = this.calls.length - 1; i >= 0; i--) {
      if (this.calls[i].name === name) return this.calls[i];
    }
    return undefined;
  }

  // --- shaders and programs -----------------------------------------
  createShader(type: number): object {
    this.record('createShader', type);
    return { id: this.handle++ };
  }
  shaderSource(shader: object, source: string): void {
    this.record('shaderSource', shader, source);
  }
  compileShader(shader: object): void {
    this.record('compileShader', shader);
  }
  getShaderParameter(): boolean {
    return true;
  }
  getShaderInfoLog(): string {
    return '';
  }
  deleteShader(): void {}

  createProgram(): object {
    this.record('createProgram');
    return { id: this.handle++ };
  }
  attachShader(): void {}
  bindAttribLocation(program: object, index: number, name: string): void {
    this.record('bindAttribLocation', index, name);
    const attrs = (program as { attributes?: Map<string, number> }).attributes;
    if (attrs) attrs.set(name, index);
  }
  linkProgram(): void {}
  getProgramParameter(): boolean {
    return true;
  }
  getProgramInfoLog(): string {
    return '';
  }
  deleteProgram(): void {}

  getUniformLocation(_program: object, name: string): object {
    const location = { id: this.handle++, name };
    this.uniformNames.set(location, name);
    return location;
  }
  getAttribLocation(program: object, name: string): number {
    const attrs = (program as { attributes?: Map<string, number> }).attributes;
    if (attrs?.has(name)) return attrs.get(name)!;
    return -1;
  }

  // --- textures and buffers ------------------------------------------
  createTexture(): object {
    this.record('createTexture');
    this.texturesCreated.push(this.handle);
    return { id: this.handle++ };
  }
  bindTexture(): void {}
  pixelStorei(): void {}
  texImage2D(...args: unknown[]): void {
    this.record('texImage2D', ...args);
  }
  texSubImage2D(...args: unknown[]): void {
    this.record('texSubImage2D', ...args);
  }
  texParameteri(): void {}

  createFramebuffer(): object {
    this.record('createFramebuffer');
    return { id: this.handle++ };
  }
  bindFramebuffer(): void {}
  framebufferTexture2D(): void {}

  createBuffer(): object {
    this.record('createBuffer');
    return { id: this.handle++ };
  }
  bindBuffer(): void {}
  bufferData(...args: unknown[]): void {
    this.record('bufferData', ...args);
    this.bufferDataPayloads.push(args[1]);
  }
  deleteBuffer(): void {}

  // --- drawing -------------------------------------------------------
  enableVertexAttribArray(index: number): void {
    this.record('enableVertexAttribArray', index);
  }
  vertexAttribPointer(...args: unknown[]): void {
    this.record('vertexAttribPointer', args);
  }
  drawArrays(mode: number, first: number, count: number): void {
    this.record('drawArrays', mode, first, count);
  }
  viewport(): void {}
  clearColor(): void {}
  clear(): void {}
  enable(): void {}
  disable(): void {}
  blendFunc(): void {}
  useProgram(): void {}
  activeTexture(): void {}

  uniform1i(location: object | null, value: number): void {
    if (location) this.uniformsSet.set(this.uniformNames.get(location) ?? '?', value);
  }
  uniform1f(location: object | null, value: number): void {
    if (location) this.uniformsSet.set(this.uniformNames.get(location) ?? '?', value);
  }
  uniform2f(location: object | null, x: number, y: number): void {
    if (location) this.uniformsSet.set(this.uniformNames.get(location) ?? '?', [x, y]);
  }
  uniform3f(location: object | null, x: number, y: number, z: number): void {
    if (location) this.uniformsSet.set(this.uniformNames.get(location) ?? '?', [x, y, z]);
  }
}

/** A 2D canvas stub good enough for the glyph atlas builder. */
export function installCanvasStub(): void {
  const stubContext = {
    fillStyle: '#000',
    strokeStyle: '#000',
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    imageSmoothingEnabled: true,
    measureText: (text: string) => ({ width: text.length * 7 }),
    fillRect(): void {},
    clearRect(): void {},
    save(): void {},
    restore(): void {},
    translate(): void {},
    transform(): void {},
    beginPath(): void {},
    rect(): void {},
    clip(): void {},
    fillText(): void {},
  };
  const stubCanvas = {
    width: 0,
    height: 0,
    getContext: () => stubContext,
  };
  (globalThis as unknown as { document: unknown }).document = {
    createElement: () => stubCanvas,
  };
}

/** A canvas stub for the renderer itself. */
export function makeCanvasStub(width = 800, height = 600): HTMLCanvasElement {
  return {
    clientWidth: width,
    clientHeight: height,
    width,
    height,
    style: {} as CSSStyleDeclaration,
    addEventListener(): void {},
    getContext: () => null,
  } as unknown as HTMLCanvasElement;
}
