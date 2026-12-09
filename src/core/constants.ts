/**
 * Global tuning constants for the whole game.
 *
 * Coordinate system
 * -----------------
 * The world is measured in *cells* (one ASCII character cell).  Cell width is
 * half of cell height, exactly like a classic terminal, so a character is
 * twice as tall as it is wide.
 *
 * Screen space: y grows downwards, row 0 is the top row.
 * World space:  y grows downwards as well, row 0 is the top of the world.
 */

/** Cell width / cell height. A terminal cell is half as wide as it is tall. */
export const CELL_ASPECT = 0.5;

/** Vertical resolution of the ASCII screen, in cells. */
export const SCREEN_ROWS = 40;

/** Minimum horizontal resolution, so tiny windows still work. */
export const MIN_SCREEN_COLS = 40;

/** World size in cells. */
export const WORLD_COLS = 1200;
export const WORLD_ROWS = 64;

/** First solid ground row of the world. */
export const GROUND_ROW = 40;

/** World row shown at the top of the screen when the camera is at rest. */
export const CAMERA_REST_Y = 12;

/** Title shown in the HUD. */
export const GAME_TITLE = 'VET';

/** Random seed for the world + background generation (deterministic). */
export const WORLD_SEED = 0x5eed;

/** Fixed simulation step, in seconds. */
export const FIXED_DT = 1 / 120;

/** Maximum number of simulation steps per rendered frame. */
export const MAX_STEPS = 5;

/* ------------------------------------------------------------------ */
/* Player physics                                                     */
/* ------------------------------------------------------------------ */

/*
 * Physics is measured in cells.  A cell is 0.5 visual units wide and 1 visual
 * unit tall, so horizontal numbers look "twice as big" as vertical ones for
 * the same perceived distance: the player is 4 cells wide (2 units) and
 * 6.4 cells tall (6.4 units), roughly human proportions on screen.
 */
export const PLAYER_W = 4.0; // collision box width, in cells
export const PLAYER_H = 6.4; // collision box height, in cells
export const RUN_SPEED = 16.0; // cells / second
export const SPRINT_SPEED = 22.0; // cells / second while sprinting
export const GROUND_ACCEL = 120;
export const AIR_ACCEL = 62;
export const GROUND_FRICTION = 105;
export const AIR_FRICTION = 24;
export const GRAVITY = 70;
export const MAX_FALL_SPEED = 62;
export const JUMP_SPEED = 30.0;
/** Upward speed kept when the jump button is released early. */
export const JUMP_CUT_SPEED = 13.0;
export const COYOTE_TIME = 0.09;
export const JUMP_BUFFER_TIME = 0.11;

/* ------------------------------------------------------------------ */
/* Rendering                                                           */
/* ------------------------------------------------------------------ */

/** Atlas is a 16x16 grid of glyphs (256 slots). */
export const ATLAS_COLS = 16;
export const ATLAS_ROWS = 16;
export const GLYPH_COUNT = ATLAS_COLS * ATLAS_ROWS;

/** ASCII code point of the first glyph in the atlas slot order. */
export const GLYPH_ASCII_BASE = 32;

/** Procedurally drawn glyph slots (pure ASCII text stays in slots 0..94). */
export const GLYPH_BLOCK_FULL = 128;
export const GLYPH_BLOCK_3Q = 129;
export const GLYPH_BLOCK_HALF = 130;
export const GLYPH_BLOCK_Q = 131;
export const GLYPH_HLINE = 132;
export const GLYPH_VLINE = 133;
export const GLYPH_DIAG = 134;
export const GLYPH_DOT = 135;
export const GLYPH_BLOCK_BOTTOM_HALF = 136;
export const GLYPH_CHECKER = 137;
export const GLYPH_FRAME = 138;
export const GLYPH_DITHER = 139;
export const GLYPH_TRIANGLE = 140;
export const GLYPH_ARC = 141;

/** Number of palette entries uploaded to the GPU. */
export const PALETTE_SIZE = 256;
