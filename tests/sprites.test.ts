import { describe, expect, it } from 'vitest';
import {
  BURST,
  MATERIALS,
  MOTE,
  PLAYER_FALL,
  PLAYER_IDLE,
  PLAYER_JUMP,
  PLAYER_WALK_A,
  PLAYER_WALK_B,
  PLAYER_WALK_C,
  PLAYER_WALK_D,
} from '../src/engine/sprites';

const ALL_SPRITES = [
  PLAYER_IDLE,
  PLAYER_WALK_A,
  PLAYER_WALK_B,
  PLAYER_WALK_C,
  PLAYER_WALK_D,
  PLAYER_JUMP,
  PLAYER_FALL,
  MOTE,
  BURST,
];

describe('sprite art', () => {
  it('has rows of a consistent width', () => {
    for (const sprite of ALL_SPRITES) {
      for (const row of sprite.rows) {
        expect(row.length).toBe(sprite.width);
      }
    }
  });

  it('only uses known materials', () => {
    for (const sprite of ALL_SPRITES) {
      for (const row of sprite.rows) {
        for (const ch of row) {
          expect(MATERIALS[ch] !== undefined).toBe(true);
        }
      }
    }
  });

  it('keeps every player frame the same size', () => {
    const width = PLAYER_IDLE.width;
    const height = PLAYER_IDLE.height;
    for (const sprite of ALL_SPRITES.slice(0, 7)) {
      expect(sprite.width).toBe(width);
      expect(sprite.height).toBe(height);
    }
  });
});
