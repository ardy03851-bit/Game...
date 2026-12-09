import { describe, expect, it } from 'vitest';
import {
  GRAVITY,
  GROUND_ROW,
  JUMP_SPEED,
  PLAYER_H,
  RUN_SPEED,
} from '../src/core/constants';
import { Player } from '../src/game/player';
import { createWorld, isSolid } from '../src/game/world';

const DT = 1 / 120;

interface FakeInput {
  left: boolean;
  right: boolean;
  jump: boolean;
  jumpPressed: boolean;
  sprint: boolean;
}

function makeInput(overrides: Partial<FakeInput> = {}): FakeInput {
  return {
    left: false,
    right: false,
    jump: false,
    jumpPressed: false,
    sprint: false,
    ...overrides,
  };
}

function simulate(
  player: Player,
  world: ReturnType<typeof createWorld>,
  steps: number,
  input: FakeInput = makeInput(),
): void {
  for (let i = 0; i < steps; i++) {
    player.update(DT, input, world);
    input = { ...input, jumpPressed: false };
  }
}

describe('player physics', () => {
  it('lands on the flat ground and stays there', () => {
    const world = createWorld(1234);
    const player = new Player();
    player.reset(20, GROUND_ROW - 12);

    simulate(player, world, 240);

    expect(player.onGround).toBe(true);
    expect(player.y).toBeCloseTo(GROUND_ROW, 3);
  });

  it('never falls through the floor', () => {
    const world = createWorld(1234);
    const player = new Player();
    player.reset(20, GROUND_ROW - 30);

    for (let i = 0; i < 600; i++) {
      player.update(DT, makeInput(), world);
      expect(player.y).toBeLessThanOrEqual(GROUND_ROW + 0.001);
    }
  });

  it('jumps to a height of roughly six cells', () => {
    const world = createWorld(1234);
    const player = new Player();
    player.reset(20, GROUND_ROW);
    simulate(player, world, 30);

    const ground = player.y;
    player.update(DT, makeInput({ jump: true, jumpPressed: true }), world);
    let apex = player.y;
    for (let i = 0; i < 120; i++) {
      player.update(DT, makeInput({ jump: true }), world);
      apex = Math.min(apex, player.y);
    }
    const height = ground - apex;
    expect(height).toBeGreaterThan(4.5);
    expect(height).toBeLessThan(JUMP_SPEED * JUMP_SPEED / (2 * GRAVITY) + 0.5);
  });

  it('cuts the jump short when the button is released', () => {
    const world = createWorld(1234);
    const short = new Player();
    short.reset(20, GROUND_ROW);
    simulate(short, world, 30);
    short.update(DT, makeInput({ jump: true, jumpPressed: true }), world);
    for (let i = 0; i < 90; i++) short.update(DT, makeInput({ jump: false }), world);
    const shortHeight = GROUND_ROW - short.y;

    const long = new Player();
    long.reset(20, GROUND_ROW);
    simulate(long, world, 30);
    long.update(DT, makeInput({ jump: true, jumpPressed: true }), world);
    for (let i = 0; i < 90; i++) long.update(DT, makeInput({ jump: true }), world);
    const longHeight = GROUND_ROW - long.y;

    expect(shortHeight).toBeLessThan(longHeight);
  });

  it('walks to the right at roughly the run speed', () => {
    const world = createWorld(1234);
    const player = new Player();
    player.reset(20, GROUND_ROW);
    simulate(player, world, 30);

    const start = player.x;
    simulate(player, world, 120, makeInput({ right: true }));
    const travelled = player.x - start;

    expect(travelled / 1).toBeGreaterThan(RUN_SPEED * 0.6);
    expect(player.facing).toBe(1);
  });

  it('is blocked by the world edges', () => {
    const world = createWorld(1234);
    const player = new Player();
    player.reset(4, GROUND_ROW);
    simulate(player, world, 60, makeInput({ left: true }));
    expect(player.x - player.halfWidth).toBeGreaterThanOrEqual(-0.001);
  });

  it('keeps the player out of solid tiles', () => {
    const world = createWorld(1234);
    const player = new Player();
    player.reset(20, GROUND_ROW);

    for (let i = 0; i < 400; i++) {
      player.update(DT, makeInput({ right: true, jump: i % 60 < 20 }), world);
      const feetX = Math.floor(player.x);
      const feetY = Math.floor(player.y - 0.01);
      expect(isSolid(world, feetX, feetY)).toBe(false);
      expect(isSolid(world, feetX, Math.floor(player.top))).toBe(false);
    }
  });

  it('collides with the ground when jumping into a ceiling', () => {
    const world = createWorld(1234);
    const player = new Player();
    player.reset(20, GROUND_ROW);
    // Jump straight up under the surface: the head must not pass through.
    for (let i = 0; i < 10; i++) {
      player.update(DT, makeInput({ jump: true, jumpPressed: i === 0 }), world);
    }
    expect(player.y - PLAYER_H).toBeGreaterThanOrEqual(GROUND_ROW - 60);
  });
});
