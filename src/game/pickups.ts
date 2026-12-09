import { GROUND_ROW } from '../core/constants';
import { Rng } from '../core/rng';
import type { SpriteInstance } from '../engine/instances';
import { C } from '../engine/palette';
import { asciiGlyph } from '../engine/sprites';
import type { Player } from './player';
import { TILE_PLATFORM, tileAt } from './world';
import type { World } from './world';

export interface Mote {
  x: number;
  y: number;
  taken: boolean;
  phase: number;
}

/** Floating collectables scattered along the level. */
export class Motes {
  readonly list: Mote[] = [];

  constructor(world: World, seed: number) {
    const rng = new Rng(seed ^ 0x9e37);
    // Motes float above the ground every now and then.
    for (let x = 24; x < world.cols - 20; x += rng.int(22, 46)) {
      this.list.push({
        x,
        y: GROUND_ROW - 3,
        taken: false,
        phase: rng.range(0, Math.PI * 2),
      });
    }
    // Motes sitting on top of platforms.
    for (let x = 0; x < world.cols; x++) {
      if (tileAt(world, x, GROUND_ROW - 6) !== TILE_PLATFORM) continue;
      if (tileAt(world, x, GROUND_ROW - 7) !== 0) continue;
      if (!rng.chance(0.35)) continue;
      this.list.push({ x, y: GROUND_ROW - 8, taken: false, phase: rng.range(0, Math.PI * 2) });
    }
  }

  /** Returns how many motes were collected this frame. */
  check(player: Player): number {
    let collected = 0;
    const centre = player.y - player.height * 0.5;
    for (const mote of this.list) {
      if (mote.taken) continue;
      if (Math.abs(mote.x - player.x) < 3.2 && Math.abs(mote.y - centre) < 4.2) {
        mote.taken = true;
        collected++;
      }
    }
    return collected;
  }

  collect(out: SpriteInstance[], time: number, camX = 0, camY = 0): void {
    for (const mote of this.list) {
      if (mote.taken) continue;
      const bob = Math.sin(time * 2.4 + mote.phase) * 0.6;
      out.push({
        x: mote.x - camX - 0.5,
        y: mote.y - camY - 1 + bob,
        w: 1,
        h: 1,
        glyph: asciiGlyph('*'),
        fg: C.GOLD,
        bg: 0,
        opaqueBg: false,
        glow: 0.85,
        alpha: 1,
      });
      out.push({
        x: mote.x - camX - 0.5,
        y: mote.y - camY + bob,
        w: 1,
        h: 1,
        glyph: asciiGlyph('.'),
        fg: C.AMBER,
        bg: 0,
        opaqueBg: false,
        glow: 0.4,
        alpha: 0.8,
      });
    }
  }

  get remaining(): number {
    let n = 0;
    for (const m of this.list) if (!m.taken) n++;
    return n;
  }
}
