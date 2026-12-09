import { describe, expect, it } from 'vitest';
import {
  declaredAttributes,
  declaredUniforms,
  PROGRAMS,
} from '../src/engine/programs';

function balanced(source: string): boolean {
  let braces = 0;
  let parens = 0;
  for (const ch of source) {
    if (ch === '{') braces++;
    else if (ch === '}') braces--;
    else if (ch === '(') parens++;
    else if (ch === ')') parens--;
    if (braces < 0 || parens < 0) return false;
  }
  return braces === 0 && parens === 0;
}

describe('GLSL programs', () => {
  it('has balanced braces and parentheses', () => {
    for (const program of PROGRAMS) {
      expect(balanced(program.vertex), program.name).toBe(true);
      expect(balanced(program.fragment), program.name).toBe(true);
    }
  });

  it('declares every uniform the renderer binds', () => {
    for (const program of PROGRAMS) {
      const declared = new Set([
        ...declaredUniforms(program.vertex),
        ...declaredUniforms(program.fragment),
      ]);
      for (const uniform of program.uniforms) {
        expect(declared.has(uniform), `${program.name}: ${uniform}`).toBe(true);
      }
    }
  });

  it('declares every attribute the renderer binds', () => {
    for (const program of PROGRAMS) {
      const declared = new Set(declaredAttributes(program.vertex));
      for (const attribute of program.attributes) {
        expect(declared.has(attribute), `${program.name}: ${attribute}`).toBe(true);
      }
    }
  });

  it('does not declare uniforms that are never bound', () => {
    for (const program of PROGRAMS) {
      const declared = new Set([
        ...declaredUniforms(program.vertex),
        ...declaredUniforms(program.fragment),
      ]);
      for (const uniform of declared) {
        expect(program.uniforms.includes(uniform), `${program.name}: ${uniform}`).toBe(true);
      }
    }
  });

  it('writes the fragment colour and uses precision qualifiers', () => {
    for (const program of PROGRAMS) {
      expect(program.fragment).toContain('precision');
      expect(program.fragment).toContain('gl_FragColor');
    }
  });
});
