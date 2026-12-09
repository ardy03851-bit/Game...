import { Rng } from '../core/rng';
import type { SpriteInstance } from '../engine/instances';
import { C } from '../engine/palette';
import { asciiGlyph } from '../engine/sprites';

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  glyph: number;
  color: number;
  glow: number;
  size: number;
  gravity: number;
}

const BURST_GLYPHS = ['*', '+', '.', 'o', 'x'];

/** Lightweight ASCII particle system. */
export class ParticleSystem {
  readonly particles: Particle[] = [];
  private rng = new Rng(0xb17e);

  get count(): number {
    return this.particles.length;
  }

  burst(x: number, y: number, count: number, color = C.GOLD, speed = 6): void {
    for (let i = 0; i < count; i++) {
      const angle = this.rng.range(0, Math.PI * 2);
      const v = this.rng.range(speed * 0.3, speed);
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v - speed * 0.25,
        life: this.rng.range(0.35, 0.8),
        maxLife: 0.8,
        glyph: asciiGlyph(this.rng.pick(BURST_GLYPHS)),
        color,
        glow: 0.7,
        size: 1,
        gravity: 18,
      });
    }
  }

  /** Dust kicked up when the player lands. */
  dust(x: number, y: number, amount: number, dir: number): void {
    for (let i = 0; i < amount; i++) {
      this.particles.push({
        x: x + this.rng.range(-1.5, 1.5),
        y,
        vx: dir * this.rng.range(0.5, 3),
        vy: -this.rng.range(0.5, 2.2),
        life: this.rng.range(0.2, 0.5),
        maxLife: 0.5,
        glyph: asciiGlyph(this.rng.chance(0.5) ? '.' : ':'),
        color: C.FOG,
        glow: 0,
        size: 1,
        gravity: 10,
      });
    }
  }

  update(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  collect(out: SpriteInstance[], camX = 0, camY = 0): void {
    for (const p of this.particles) {
      const fade = Math.min(1, p.life / (p.maxLife * 0.6));
      out.push({
        x: p.x - camX,
        y: p.y - camY,
        w: p.size,
        h: p.size,
        glyph: p.glyph,
        fg: p.color,
        bg: 0,
        opaqueBg: false,
        glow: p.glow * fade,
        alpha: fade,
      });
    }
  }

  clear(): void {
    this.particles.length = 0;
  }
}
