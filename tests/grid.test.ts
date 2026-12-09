import { describe, expect, it } from 'vitest';
import { Grid } from '../src/engine/grid';
import { C } from '../src/engine/palette';
import { asciiGlyph } from '../src/engine/sprites';

describe('glyph grid', () => {
  it('packs and unpacks cells', () => {
    const grid = new Grid(10, 5);
    grid.set(3, 2, 42, 7, 9, 128);
    expect(grid.getGlyph(3, 2)).toBe(42);
    expect(grid.getFg(3, 2)).toBe(7);
    expect(grid.getBg(3, 2)).toBe(9);
    expect(grid.get(3, 2) >>> 24).toBe(128);
  });

  it('ignores writes outside of the buffer', () => {
    const grid = new Grid(4, 4);
    expect(() => grid.set(-1, 0, 1, 1)).not.toThrow();
    expect(() => grid.set(0, 99, 1, 1)).not.toThrow();
    expect(grid.getGlyph(0, 0)).toBe(0);
  });

  it('writes text as glyph slots', () => {
    const grid = new Grid(20, 3);
    const end = grid.drawText(2, 1, 'VET', C.MINT);
    expect(end).toBe(5);
    expect(grid.getGlyph(2, 1)).toBe(asciiGlyph('V'));
    expect(grid.getGlyph(3, 1)).toBe(asciiGlyph('E'));
    expect(grid.getGlyph(4, 1)).toBe(asciiGlyph('T'));
    expect(grid.getGlyph(5, 1)).toBe(0);
  });

  it('skips spaces but keeps the background', () => {
    const grid = new Grid(10, 2);
    grid.drawText(0, 0, 'A B', C.PALE, C.INK);
    expect(grid.getGlyph(0, 0)).toBe(asciiGlyph('A'));
    expect(grid.getGlyph(1, 0)).toBe(0);
    expect(grid.getBg(1, 0)).toBe(C.INK);
    expect(grid.getGlyph(2, 0)).toBe(asciiGlyph('B'));
  });

  it('fills rows and rectangles', () => {
    const grid = new Grid(10, 6);
    grid.fillRow(2, asciiGlyph('#'), C.PALE, C.INK);
    for (let x = 0; x < 10; x++) {
      expect(grid.getGlyph(x, 2)).toBe(asciiGlyph('#'));
      expect(grid.getBg(x, 2)).toBe(C.INK);
    }
    grid.fillRect(2, 3, 3, 2, asciiGlyph('*'), C.GOLD, C.VOID);
    expect(grid.getGlyph(2, 3)).toBe(asciiGlyph('*'));
    expect(grid.getGlyph(4, 3)).toBe(asciiGlyph('*'));
    expect(grid.getGlyph(5, 3)).toBe(0);
    expect(grid.getGlyph(2, 5)).toBe(0);
  });

  it('keeps colours when only the glyph changes', () => {
    const grid = new Grid(4, 4);
    grid.set(1, 1, 5, 11, 22, 33);
    grid.setGlyph(1, 1, 9);
    expect(grid.getGlyph(1, 1)).toBe(9);
    expect(grid.getFg(1, 1)).toBe(11);
    expect(grid.getBg(1, 1)).toBe(22);
    expect(grid.get(1, 1) >>> 24).toBe(33);
  });
});
