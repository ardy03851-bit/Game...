/**
 * The glyph buffer.
 *
 * Every visible cell of the ASCII screen is stored as a single 32 bit word:
 *
 *   bits  0..7   glyph slot in the atlas (0 = blank)
 *   bits  8..15  foreground palette index
 *   bits 16..23  background palette index
 *   bits 24..31  glow / emissive amount (0..255)
 *
 * Keeping the whole screen in one typed array makes the scene composition a
 * tight loop with no allocations, and it can be uploaded to the GPU in a
 * single call every frame.
 */
export const GLYPH_SPACE = 0;

export class Grid {
  readonly cols: number;
  readonly rows: number;
  readonly data: Uint32Array;

  constructor(cols: number, rows: number) {
    this.cols = cols;
    this.rows = rows;
    this.data = new Uint32Array(cols * rows);
  }

  get length(): number {
    return this.data.length;
  }

  inside(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.cols && y < this.rows;
  }

  set(x: number, y: number, glyph: number, fg: number, bg = 0, glow = 0): void {
    if (!this.inside(x, y)) return;
    this.data[y * this.cols + x] =
      (glyph & 255) | ((fg & 255) << 8) | ((bg & 255) << 16) | ((glow & 255) << 24);
  }

  /** Write a glyph but keep the existing colours. */
  setGlyph(x: number, y: number, glyph: number): void {
    if (!this.inside(x, y)) return;
    const i = y * this.cols + x;
    const v = this.data[i];
    this.data[i] = (v & 0xffffff00) | (glyph & 255);
  }

  /** Write a foreground colour but keep the glyph and background. */
  setFg(x: number, y: number, fg: number): void {
    if (!this.inside(x, y)) return;
    const i = y * this.cols + x;
    const v = this.data[i];
    this.data[i] = (v & 0xffff00ff) | ((fg & 255) << 8);
  }

  /** Write a background colour but keep the glyph and foreground. */
  setBg(x: number, y: number, bg: number): void {
    if (!this.inside(x, y)) return;
    const i = y * this.cols + x;
    const v = this.data[i];
    this.data[i] = (v & 0xff00ffff) | ((bg & 255) << 16);
  }

  setGlow(x: number, y: number, glow: number): void {
    if (!this.inside(x, y)) return;
    const i = y * this.cols + x;
    const v = this.data[i];
    this.data[i] = (v & 0x00ffffff) | ((glow & 255) << 24);
  }

  get(x: number, y: number): number {
    if (!this.inside(x, y)) return 0;
    return this.data[y * this.cols + x];
  }

  getGlyph(x: number, y: number): number {
    return this.get(x, y) & 255;
  }

  getFg(x: number, y: number): number {
    return (this.get(x, y) >>> 8) & 255;
  }

  getBg(x: number, y: number): number {
    return (this.get(x, y) >>> 16) & 255;
  }

  clear(glyph = GLYPH_SPACE, fg = 0, bg = 0, glow = 0): void {
    const packed = (glyph & 255) | ((fg & 255) << 8) | ((bg & 255) << 16) | ((glow & 255) << 24);
    this.data.fill(packed);
  }

  fillRect(
    x: number,
    y: number,
    w: number,
    h: number,
    glyph: number,
    fg: number,
    bg = 0,
    glow = 0,
  ): void {
    const x0 = Math.max(0, x | 0);
    const y0 = Math.max(0, y | 0);
    const x1 = Math.min(this.cols, (x + w) | 0);
    const y1 = Math.min(this.rows, (y + h) | 0);
    const packed = (glyph & 255) | ((fg & 255) << 8) | ((bg & 255) << 16) | ((glow & 255) << 24);
    for (let yy = y0; yy < y1; yy++) {
      this.data.fill(packed, yy * this.cols + x0, yy * this.cols + x1);
    }
  }

  /** Fill a whole row with the same cell. */
  fillRow(y: number, glyph: number, fg: number, bg = 0, glow = 0): void {
    if (y < 0 || y >= this.rows) return;
    const packed = (glyph & 255) | ((fg & 255) << 8) | ((bg & 255) << 16) | ((glow & 255) << 24);
    this.data.fill(packed, y * this.cols, (y + 1) * this.cols);
  }

  /** Draw a string of ASCII text. Returns the x position after the last glyph. */
  drawText(x: number, y: number, text: string, fg: number, bg = 0, glow = 0): number {
    let cx = x;
    for (let i = 0; i < text.length; i++) {
      const code = text.charCodeAt(i);
      if (code !== 32) {
        this.set(cx, y, code - 32, fg, bg, glow);
      } else if (bg !== 0 || glow !== 0) {
        this.set(cx, y, GLYPH_SPACE, fg, bg, glow);
      }
      cx++;
    }
    return cx;
  }

  /** Draw text so that it ends at `right` (exclusive). */
  drawTextRight(right: number, y: number, text: string, fg: number, bg = 0, glow = 0): void {
    this.drawText(right - text.length, y, text, fg, bg, glow);
  }

  drawTextCentered(cx: number, y: number, text: string, fg: number, bg = 0, glow = 0): void {
    this.drawText(Math.round(cx - text.length / 2), y, text, fg, bg, glow);
  }
}
