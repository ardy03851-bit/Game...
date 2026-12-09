# VET

A small ASCII side-scrolling platformer, rendered by a **custom WebGL ASCII engine**.
You look at yourself in 2D, the background is layered and parallaxed, and you walk and
jump across a long flat "smash" area.

No music yet - the game is built so that a track can be dropped in later.

---

## Play it

| Action | Keyboard | Touch | Gamepad |
| --- | --- | --- | --- |
| Move | `A` / `D` or `←` / `→` | on-screen `‹` `›` buttons | stick / d-pad |
| Jump | `Space`, `W`, `↑` or `Z` | on-screen `JUMP` button | `A` / `B` |
| Sprint | `Shift` | - | - |

Collect the golden `*` motes for points. The score, distance and mote counter live in
the status bar at the top of the screen.

---

## Running it locally

```bash
npm install
npm run dev        # dev server on http://localhost:5173
```

Other scripts:

```bash
npm test           # unit tests (vitest)
npm run typecheck  # tsc --noEmit
npm run build      # type-check + production build into docs/
npm run dump       # print a frame of the game as text in the terminal
```

`npm run dump` is handy while iterating: it renders the scene through the exact same
code the game uses and prints it as plain ASCII, so you can see the level without a GPU.

---

## Publishing to GitHub Pages

The repository is set up so that either Pages setting works:

1. **Pages → Source: GitHub Actions** (recommended).
   `.github/workflows/pages.yml` builds and deploys `docs/` on every push to `main`.
   Nothing else to do - just enable Pages in *Settings → Pages* and pick
   *GitHub Actions* as the source.

2. **Pages → Source: Deploy from a branch → `main` / `/docs`**.
   The built site is committed in `docs/`, so it is served as-is. Run `npm run build`
   and commit `docs/` whenever you change the game.

Either way the live URL is
`https://ardy03851-bit.github.io/Game.../` (the exact path depends on the repository
name).

---

## How it works

```
src/
  core/          constants, math, seeded RNG, input (keyboard + touch + gamepad)
  engine/        the ASCII renderer
    atlas.ts       builds the 16x16 glyph atlas (monospace font + procedural blocks)
    palette.ts     32 colour palette, uploaded as a 256x1 texture
    grid.ts        the glyph buffer: one 32 bit word per screen cell
    instances.ts   sprites placed on a sub-cell grid
    glutil.ts      small WebGL helpers
    programs.ts    every GPU program, its attributes and its uniforms
    shaders.ts     GLSL ES 1.00 sources
    renderer.ts    the renderer: scene pass, sprite pass, bloom, post
  game/          the game itself
    world.ts       the level: a flat smash area with floating platforms
    player.ts      physics: run, jump, coyote time, jump buffering
    camera.ts      follow camera with look-ahead and screen shake
    background.ts  the parallax layers (stars, ridges, city, pillars, foreground)
    scene.ts       composes the world into the glyph buffer
    hud.ts, particles.ts, pickups.ts
tools/
  frameDump.ts   head-less frame renderer (prints the game as text)
tests/           vitest suites, including a mock WebGL context
```

### The ASCII engine

Everything on screen is a character cell. A cell is half as wide as it is tall, exactly
like a terminal, so text keeps its natural proportions at any screen size.

* The **glyph buffer** holds one packed 32 bit word per cell (glyph, foreground colour,
  background colour, glow). The whole screen is a single `Uint32Array` that is uploaded
  to the GPU in one call per frame.
* The **glyph atlas** is a 16x16 grid drawn at runtime with the system monospace font
  plus a handful of procedurally drawn blocks (solid, three quarter, half, quarter,
  hatching, frames...). It is rebuilt whenever the cell size changes so one atlas texel
  maps onto one screen pixel - no filtering artefacts, no bleeding between glyphs.
* The **palette** is a 32 colour table uploaded as a texture, so colours can be
  remapped at runtime.
* The **render pipeline** is:
  1. *Scene pass* - a full screen shader that looks up the glyph buffer per pixel,
     samples the atlas and mixes the foreground and background colours.
  2. *Sprite pass* - moving objects (the player, motes, particles) are drawn as
     individual glyphs on a sub-cell grid, which keeps movement smooth.
  3. *Bloom* - a bright pass and a separable blur at quarter resolution.
  4. *Composite* - barrel distortion, chromatic aberration, scanlines, vignette, film
     grain and a flash channel.

Everything is written against the WebGL 1 profile (GLSL ES 1.00), so it also runs on
older iPads; a WebGL 2 context is used when the browser provides one.

### Why the world is measured in cells

A cell is 0.5 visual units wide and 1 visual unit tall. The player is 4 cells wide and
6.4 cells tall, which is roughly human proportions on screen, and the run speed of 16
cells per second is 8 visual units per second - about one body height per second.

---

## Notes for iterating

* The world and the background are generated from a fixed seed (`WORLD_SEED`), so the
  level is identical on every run and every device.
* `src/core/constants.ts` holds most of the tuning knobs: physics, world size, screen
  resolution and the atlas layout.
* `src/engine/palette.ts` holds the colours; the named `C.*` constants are used
  everywhere else.
* Sprites are plain text (`src/engine/sprites.ts`). Every row of a sprite must have the
  same width - there is a test for that.
