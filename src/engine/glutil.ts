/** Small WebGL helpers: context creation, programs, textures and framebuffers. */

export type GL = WebGLRenderingContext;

export interface ContextOptions {
  alpha?: boolean;
  antialias?: boolean;
  depth?: boolean;
  stencil?: boolean;
  premultipliedAlpha?: boolean;
  preserveDrawingBuffer?: boolean;
}

export function getContext(
  canvas: HTMLCanvasElement,
  options: ContextOptions = {},
): GL | null {
  const attrs: WebGLContextAttributes & ContextOptions = {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: true,
    preserveDrawingBuffer: false,
    powerPreference: 'high-performance',
    ...options,
  };
  const gl =
    (canvas.getContext('webgl', attrs) as GL | null) ??
    (canvas.getContext('experimental-webgl', attrs) as GL | null);
  return gl;
}

export function compileShader(gl: GL, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('Unable to create shader');
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader) ?? 'unknown error';
    gl.deleteShader(shader);
    throw new Error(`Shader compile failed: ${log}\n${source}`);
  }
  return shader;
}

export interface ProgramInfo {
  program: WebGLProgram;
  uniforms: Record<string, WebGLUniformLocation | null>;
  attribs: Record<string, number>;
}

export function createProgram(
  gl: GL,
  vertexSource: string,
  fragmentSource: string,
  attributeNames: string[],
  uniformNames: string[],
): ProgramInfo {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vertexSource);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource);
  const program = gl.createProgram();
  if (!program) throw new Error('Unable to create program');
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  // Pin the attribute order to a predictable location list so shared
  // geometry (the full screen quad) can be reused by several programs.
  attributeNames.forEach((name, index) => gl.bindAttribLocation(program, index, name));
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(program) ?? 'unknown error';
    gl.deleteProgram(program);
    throw new Error(`Program link failed: ${log}`);
  }
  const uniforms: Record<string, WebGLUniformLocation | null> = {};
  for (const name of uniformNames) uniforms[name] = gl.getUniformLocation(program, name);
  const attribs: Record<string, number> = {};
  for (const name of attributeNames) attribs[name] = gl.getAttribLocation(program, name);
  return { program, uniforms, attribs };
}

export interface TextureOptions {
  width: number;
  height: number;
  data?: TexImageSource | ArrayBufferView | null;
  filter?: number;
  wrap?: number;
  flipY?: boolean;
}

export function createTexture(gl: GL, options: TextureOptions): WebGLTexture {
  const tex = gl.createTexture();
  if (!tex) throw new Error('Unable to create texture');
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  if (options.flipY) gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
  const upload = gl.texImage2D.bind(gl) as (
    target: number,
    level: number,
    internalformat: number,
    width: number,
    height: number,
    border: number,
    format: number,
    type: number,
    pixels: ArrayBufferView | TexImageSource | null,
  ) => void;
  upload(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    options.width,
    options.height,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    options.data ?? null,
  );
  if (options.flipY) gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
  const filter = options.filter ?? gl.NEAREST;
  const wrap = options.wrap ?? gl.CLAMP_TO_EDGE;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  gl.bindTexture(gl.TEXTURE_2D, null);
  return tex;
}

export interface Framebuffer {
  framebuffer: WebGLFramebuffer;
  texture: WebGLTexture;
  width: number;
  height: number;
}

export function createFramebuffer(
  gl: GL,
  width: number,
  height: number,
  filter?: number,
): Framebuffer {
  const texture = createTexture(gl, {
    width,
    height,
    filter: filter ?? gl.LINEAR,
    wrap: gl.CLAMP_TO_EDGE,
  });
  const framebuffer = gl.createFramebuffer();
  if (!framebuffer) throw new Error('Unable to create framebuffer');
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  gl.framebufferTexture2D(
    gl.FRAMEBUFFER,
    gl.COLOR_ATTACHMENT0,
    gl.TEXTURE_2D,
    texture,
    0,
  );
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { framebuffer, texture, width, height };
}

export function resizeFramebuffer(gl: GL, fb: Framebuffer, width: number, height: number): void {
  if (fb.width === width && fb.height === height) return;
  fb.width = width;
  fb.height = height;
  gl.bindTexture(gl.TEXTURE_2D, fb.texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.bindTexture(gl.TEXTURE_2D, null);
}

/** A full-screen quad drawn as a triangle strip. */
export class FullscreenQuad {
  private buffer: WebGLBuffer;

  constructor(private gl: GL) {
    const buffer = gl.createBuffer();
    if (!buffer) throw new Error('Unable to create buffer');
    this.buffer = buffer;
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 0, 0, 1, -1, 1, 0, -1, 1, 0, 1, 1, 1, 1, 1]),
      gl.STATIC_DRAW,
    );
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
  }

  draw(): void {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 16, 8);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
  }
}
