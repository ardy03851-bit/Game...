/**
 * GLSL ES 1.00 shaders.  Written against the WebGL 1 profile so the game
 * runs on the widest possible range of devices (including older iPads),
 * while still using a WebGL 2 context when one is available.
 */

export const QUAD_VERT = `
attribute vec2 aPosition;
attribute vec2 aUv;
varying vec2 vUv;
void main() {
  vUv = aUv;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

/* ------------------------------------------------------------------ */
/* Scene pass: turns the glyph buffer into pixels.                     */
/* ------------------------------------------------------------------ */
export const SCENE_FRAG = `
precision highp float;
varying vec2 vUv;

uniform sampler2D uGridTex;   // R = glyph, G = fg palette, B = bg palette, A = glow
uniform sampler2D uAtlas;     // 16x16 glyph atlas
uniform sampler2D uPalette;   // 256x1 palette
uniform vec2 uGridSize;       // columns, rows
uniform vec2 uAtlasCell;      // atlas cell size in texels
uniform float uTime;

vec3 pal(float id) {
  return texture2D(uPalette, vec2((id + 0.5) / 256.0, 0.5)).rgb;
}

void main() {
  // Screen rows run downwards, so flip the incoming V coordinate.
  vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
  vec2 cellF = uv * uGridSize;
  vec2 cell = floor(cellF);
  vec2 local = cellF - cell;

  vec4 g = texture2D(uGridTex, (cell + 0.5) / uGridSize);
  float glyph = floor(g.r * 255.0 + 0.5);
  float fgId  = floor(g.g * 255.0 + 0.5);
  float bgId  = floor(g.b * 255.0 + 0.5);
  float glow  = g.a;

  float gcol = mod(glyph, 16.0);
  float grow = floor(glyph / 16.0);

  // Clamp inside the atlas cell so neighbouring glyphs cannot bleed in.
  vec2 inset = vec2(0.5) / uAtlasCell;
  vec2 localClamped = clamp(local, inset, vec2(1.0) - inset);
  vec2 atlasUv = (vec2(gcol, grow) + localClamped) / 16.0;
  float coverage = texture2D(uAtlas, atlasUv).r;

  vec3 fg = pal(fgId);
  vec3 bg = pal(bgId);
  vec3 color = mix(bg, fg, coverage);
  color += fg * glow * 0.9;

  gl_FragColor = vec4(color, 1.0);
}
`;

/* ------------------------------------------------------------------ */
/* Sprite pass: individual glyphs placed on a sub-cell grid.          */
/* ------------------------------------------------------------------ */
export const SPRITE_VERT = `
attribute vec2 aCorner;  // 0..1 quad corner
attribute vec2 aPos;     // top-left position in cells
attribute vec2 aSize;    // size in cells
attribute vec4 aMeta;    // glyph, fg, bg, opaqueBg
attribute vec2 aExtra;   // glow, alpha

uniform vec2 uResolution;  // drawing buffer size in pixels
uniform vec2 uGridSize;    // columns, rows

varying vec2 vLocal;
varying vec4 vMeta;
varying vec2 vExtra;

void main() {
  vec2 cellPx = uResolution / uGridSize;
  vec2 px = (aPos + aCorner * aSize) * cellPx;
  vec2 clip = (px / uResolution) * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
  vLocal = aCorner;
  vMeta = aMeta;
  vExtra = aExtra;
}
`;

export const SPRITE_FRAG = `
precision highp float;
varying vec2 vLocal;
varying vec4 vMeta;
varying vec2 vExtra;

uniform sampler2D uAtlas;
uniform sampler2D uPalette;
uniform vec2 uAtlasCell;

vec3 pal(float id) {
  return texture2D(uPalette, vec2((id + 0.5) / 256.0, 0.5)).rgb;
}

void main() {
  float glyph = vMeta.x;
  float gcol = mod(glyph, 16.0);
  float grow = floor(glyph / 16.0);

  vec2 inset = vec2(0.5) / uAtlasCell;
  vec2 local = clamp(vLocal, inset, vec2(1.0) - inset);
  vec2 atlasUv = (vec2(gcol, grow) + local) / 16.0;
  float coverage = texture2D(uAtlas, atlasUv).r;

  vec3 fg = pal(vMeta.y);
  vec3 bg = pal(vMeta.z);
  bool opaque = vMeta.w > 0.5;

  vec3 rgb = opaque ? mix(bg, fg, coverage) : fg;
  float alpha = (opaque ? 1.0 : coverage) * vExtra.y;
  rgb += fg * vExtra.x * (opaque ? 1.0 : coverage);

  gl_FragColor = vec4(rgb * alpha, alpha);
}
`;

/* ------------------------------------------------------------------ */
/* Bloom: bright pass + separable blur.                                */
/* ------------------------------------------------------------------ */
export const BRIGHT_FRAG = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uScene;
uniform vec2 uTexel;
uniform float uThreshold;

void main() {
  vec3 c = texture2D(uScene, vUv + uTexel * vec2(-0.5, -0.5)).rgb
         + texture2D(uScene, vUv + uTexel * vec2( 0.5, -0.5)).rgb
         + texture2D(uScene, vUv + uTexel * vec2(-0.5,  0.5)).rgb
         + texture2D(uScene, vUv + uTexel * vec2( 0.5,  0.5)).rgb;
  c *= 0.25;
  float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float k = smoothstep(uThreshold, uThreshold + 0.35, luma);
  gl_FragColor = vec4(c * k, 1.0);
}
`;

export const BLUR_FRAG = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uDir;

void main() {
  vec3 c = texture2D(uTex, vUv).rgb * 0.227027;
  c += (texture2D(uTex, vUv + uDir * 1.384615).rgb + texture2D(uTex, vUv - uDir * 1.384615).rgb) * 0.316216;
  c += (texture2D(uTex, vUv + uDir * 3.230769).rgb + texture2D(uTex, vUv - uDir * 3.230769).rgb) * 0.070270;
  gl_FragColor = vec4(c, 1.0);
}
`;

/* ------------------------------------------------------------------ */
/* Final composite: bloom, CRT scanlines, aberration, vignette, grain. */
/* ------------------------------------------------------------------ */
export const POST_FRAG = `
precision highp float;
varying vec2 vUv;

uniform sampler2D uScene;
uniform sampler2D uBloom;
uniform vec2 uResolution;
uniform float uTime;
uniform float uBloomStrength;
uniform float uScanline;
uniform float uVignette;
uniform float uAberration;
uniform float uGrain;
uniform float uBarrel;
uniform float uFlash;
uniform float uFade;
uniform vec3 uFlashColor;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

void main() {
  vec2 uv = vUv;
  vec2 c = uv * 2.0 - 1.0;
  float r2 = dot(c, c);

  // Slight barrel distortion, like a curved CRT.
  c *= 1.0 + uBarrel * r2;
  uv = c * 0.5 + 0.5;

  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
    gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
    return;
  }

  // Chromatic aberration grows towards the edges of the screen.
  float ab = uAberration * (0.35 + r2);
  vec3 color;
  color.r = texture2D(uScene, uv + vec2(ab, 0.0)).r;
  color.g = texture2D(uScene, uv).g;
  color.b = texture2D(uScene, uv - vec2(ab, 0.0)).b;

  color += texture2D(uBloom, uv).rgb * uBloomStrength;

  // Scanlines.
  float scan = 0.5 + 0.5 * sin(uv.y * uResolution.y * 3.14159265);
  color *= mix(1.0, 0.70 + 0.30 * scan, uScanline);

  // Vignette.
  float vig = smoothstep(1.55, 0.30, length(c) * 1.15);
  color *= mix(1.0, vig, uVignette);

  // Film grain.
  float n = hash(uv * uResolution + fract(uTime) * 91.7);
  color += (n - 0.5) * uGrain;

  color = mix(color, uFlashColor, uFlash);
  color *= uFade;

  gl_FragColor = vec4(color, 1.0);
}
`;
