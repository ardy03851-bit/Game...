import {
  BLUR_FRAG,
  BRIGHT_FRAG,
  POST_FRAG,
  QUAD_VERT,
  SCENE_FRAG,
  SPRITE_FRAG,
  SPRITE_VERT,
} from './shaders';

export interface ProgramSpec {
  name: string;
  vertex: string;
  fragment: string;
  attributes: string[];
  uniforms: string[];
}

/**
 * Every GPU program used by the renderer.
 *
 * The attribute and uniform lists are the single source of truth: the
 * renderer binds exactly these, and the shader test asserts that each one is
 * actually declared in the GLSL source (a typo would otherwise be silently
 * ignored by the driver).
 */
export const PROGRAMS: ProgramSpec[] = [
  {
    name: 'scene',
    vertex: QUAD_VERT,
    fragment: SCENE_FRAG,
    attributes: ['aPosition', 'aUv'],
    uniforms: ['uGridTex', 'uAtlas', 'uPalette', 'uGridSize', 'uAtlasCell', 'uTime'],
  },
  {
    name: 'sprite',
    vertex: SPRITE_VERT,
    fragment: SPRITE_FRAG,
    attributes: ['aCorner', 'aPos', 'aSize', 'aMeta', 'aExtra'],
    uniforms: ['uResolution', 'uGridSize', 'uAtlas', 'uPalette', 'uAtlasCell'],
  },
  {
    name: 'bright',
    vertex: QUAD_VERT,
    fragment: BRIGHT_FRAG,
    attributes: ['aPosition', 'aUv'],
    uniforms: ['uScene', 'uTexel', 'uThreshold'],
  },
  {
    name: 'blur',
    vertex: QUAD_VERT,
    fragment: BLUR_FRAG,
    attributes: ['aPosition', 'aUv'],
    uniforms: ['uTex', 'uDir'],
  },
  {
    name: 'post',
    vertex: QUAD_VERT,
    fragment: POST_FRAG,
    attributes: ['aPosition', 'aUv'],
    uniforms: [
      'uScene',
      'uBloom',
      'uResolution',
      'uTime',
      'uBloomStrength',
      'uScanline',
      'uVignette',
      'uAberration',
      'uGrain',
      'uBarrel',
      'uFlash',
      'uFade',
      'uFlashColor',
    ],
  },
];

/** Extracts the names of every uniform declared in a GLSL source. */
export function declaredUniforms(source: string): string[] {
  const names: string[] = [];
  const pattern = /uniform\s+\w+\s+([^;]+);/g;
  let match = pattern.exec(source);
  while (match) {
    for (const part of match[1].split(',')) {
      const name = part.trim().split(/[\s\[]/)[0];
      if (name) names.push(name);
    }
    match = pattern.exec(source);
  }
  return names;
}

/** Extracts the names of every attribute declared in a GLSL source. */
export function declaredAttributes(source: string): string[] {
  const names: string[] = [];
  const pattern = /attribute\s+\w+\s+([^;]+);/g;
  let match = pattern.exec(source);
  while (match) {
    for (const part of match[1].split(',')) {
      const name = part.trim().split(/[\s\[]/)[0];
      if (name) names.push(name);
    }
    match = pattern.exec(source);
  }
  return names;
}
