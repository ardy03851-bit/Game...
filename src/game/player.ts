import {
  AIR_ACCEL,
  AIR_FRICTION,
  COYOTE_TIME,
  GRAVITY,
  GROUND_ACCEL,
  GROUND_FRICTION,
  JUMP_BUFFER_TIME,
  JUMP_CUT_SPEED,
  JUMP_SPEED,
  MAX_FALL_SPEED,
  PLAYER_H,
  PLAYER_W,
  RUN_SPEED,
  SPRINT_SPEED,
} from '../core/constants';
import { approach } from '../core/math';
import { isSolid } from './world';
import type { World } from './world';

export type PlayerState = 'idle' | 'run' | 'jump' | 'fall';

const EPS = 1e-4;

/**
 * The player.
 *
 * Position is stored as the centre-bottom of the collision box, in world
 * cells.  The box itself is PLAYER_W cells wide and PLAYER_H cells tall.
 */
export class Player {
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  facing: 1 | -1 = 1;
  onGround = false;
  state: PlayerState = 'idle';
  animTime = 0;
  /** Set for one frame when the player lands, used for squash + shake. */
  justLanded = false;
  /** Counts how long the player has been airborne. */
  airTime = 0;

  private coyote = 0;
  private jumpBuffer = 0;
  private jumpHeld = false;

  reset(x: number, y: number): void {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.onGround = false;
    this.state = 'idle';
    this.animTime = 0;
    this.coyote = 0;
    this.jumpBuffer = 0;
    this.jumpHeld = false;
    this.airTime = 0;
  }

  get halfWidth(): number {
    return PLAYER_W / 2;
  }

  get height(): number {
    return PLAYER_H;
  }

  /** Left edge of the collision box. */
  get left(): number {
    return this.x - this.halfWidth;
  }

  /** Right edge of the collision box. */
  get right(): number {
    return this.x + this.halfWidth;
  }

  /** Top edge of the collision box. */
  get top(): number {
    return this.y - PLAYER_H;
  }

  update(dt: number, input: { left: boolean; right: boolean; jump: boolean; jumpPressed: boolean; sprint: boolean }, world: World): void {
    this.justLanded = false;

    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const maxSpeed = input.sprint ? SPRINT_SPEED : RUN_SPEED;
    const target = dir * maxSpeed;
    const accel = this.onGround
      ? dir !== 0
        ? GROUND_ACCEL
        : GROUND_FRICTION
      : dir !== 0
        ? AIR_ACCEL
        : AIR_FRICTION;
    this.vx = approach(this.vx, target, accel * dt);
    if (dir !== 0) this.facing = dir > 0 ? 1 : -1;

    // Jump buffering + coyote time.
    if (input.jumpPressed) this.jumpBuffer = JUMP_BUFFER_TIME;
    this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    if (this.onGround) this.coyote = COYOTE_TIME;
    else this.coyote = Math.max(0, this.coyote - dt);

    if (this.jumpBuffer > 0 && this.coyote > 0) {
      this.vy = -JUMP_SPEED;
      this.onGround = false;
      this.coyote = 0;
      this.jumpBuffer = 0;
      this.state = 'jump';
    }

    // Releasing the button early cuts the jump short.
    this.jumpHeld = input.jump;
    if (!this.jumpHeld && this.vy < -JUMP_CUT_SPEED && this.state === 'jump') {
      this.vy = -JUMP_CUT_SPEED;
    }

    this.vy = Math.min(this.vy + GRAVITY * dt, MAX_FALL_SPEED);

    this.moveX(this.vx * dt, world);
    this.moveY(this.vy * dt, world);

    if (this.onGround) {
      this.airTime = 0;
      this.state = Math.abs(this.vx) > 1 ? 'run' : 'idle';
    } else {
      this.airTime += dt;
      this.state = this.vy < 0 ? 'jump' : 'fall';
    }

    this.animTime += dt * (this.state === 'run' ? Math.min(Math.abs(this.vx) / RUN_SPEED, 2) : 1);
  }

  private moveX(dx: number, world: World): void {
    if (dx === 0) return;
    this.x += dx;
    const row0 = Math.floor(this.top + EPS);
    const row1 = Math.ceil(this.y - EPS) - 1;
    if (dx > 0) {
      const col = Math.floor(this.right - EPS);
      for (let r = row0; r <= row1; r++) {
        if (isSolid(world, col, r)) {
          this.x = col - this.halfWidth;
          this.vx = 0;
          break;
        }
      }
    } else {
      const col = Math.ceil(this.left + EPS) - 1;
      for (let r = row0; r <= row1; r++) {
        if (isSolid(world, col, r)) {
          this.x = col + 1 + this.halfWidth;
          this.vx = 0;
          break;
        }
      }
    }
  }

  private moveY(dy: number, world: World): void {
    const wasOnGround = this.onGround;
    this.onGround = false;
    if (dy === 0) {
      // Even when not moving we still need to know whether we stand on ground.
      this.onGround = this.groundBelow(world);
      return;
    }
    this.y += dy;
    const col0 = Math.floor(this.left + EPS);
    const col1 = Math.ceil(this.right - EPS) - 1;
    if (dy > 0) {
      const row = Math.floor(this.y - EPS);
      for (let c = col0; c <= col1; c++) {
        if (isSolid(world, c, row)) {
          this.y = row;
          this.vy = 0;
          this.onGround = true;
          break;
        }
      }
    } else {
      const row = Math.ceil(this.top + EPS) - 1;
      for (let c = col0; c <= col1; c++) {
        if (isSolid(world, c, row)) {
          this.y = row + 1 + PLAYER_H;
          this.vy = 0;
          break;
        }
      }
    }
    if (this.onGround && !wasOnGround) {
      this.justLanded = true;
    }
  }

  /** True when there is solid ground directly under the feet. */
  groundBelow(world: World): boolean {
    const row = Math.floor(this.y + EPS);
    const col0 = Math.floor(this.left + EPS);
    const col1 = Math.ceil(this.right - EPS) - 1;
    for (let c = col0; c <= col1; c++) {
      if (isSolid(world, c, row)) return true;
    }
    return false;
  }
}
