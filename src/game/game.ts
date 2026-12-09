import {
  FIXED_DT,
  MAX_STEPS,
  WORLD_SEED,
} from '../core/constants';
import { Input } from '../core/input';
import { clamp } from '../core/math';
import { Grid } from '../engine/grid';
import type { SpriteInstance } from '../engine/instances';
import { pushSprite } from '../engine/instances';
import { C } from '../engine/palette';
import { DEFAULT_POST, type PostParams, Renderer } from '../engine/renderer';
import {
  PLAYER_FALL,
  PLAYER_IDLE,
  PLAYER_JUMP,
  PLAYER_WALK_CYCLE,
} from '../engine/sprites';
import { createBackground, updateBackground, type Background } from './background';
import { Camera } from './camera';
import { drawHud } from './hud';
import { ParticleSystem } from './particles';
import { Player } from './player';
import { Motes } from './pickups';
import { composeScene } from './scene';
import { createWorld, spawnPoint, type World } from './world';

const WALK_FRAME_TIME = 0.12;

export class Game {
  readonly renderer: Renderer;
  readonly input = new Input();
  readonly world: World;
  readonly player = new Player();
  readonly camera = new Camera();
  readonly background: Background;
  readonly particles = new ParticleSystem();
  readonly motes: Motes;

  grid: Grid;
  time = 0;
  elapsed = 0;
  score = 0;
  distance = 0;
  started = false;

  private accumulator = 0;
  private lastFrame = 0;
  private running = false;
  private instances: SpriteInstance[] = [];
  private maxX = 0;
  private flash = 0;
  private flashColor: [number, number, number] = [1, 1, 1];
  private fade = 0;
  private squash = 0;

  constructor(canvas: HTMLCanvasElement, context?: WebGLRenderingContext) {
    this.renderer = new Renderer(canvas, context);
    this.grid = new Grid(this.renderer.layout.cols, this.renderer.layout.rows);
    this.world = createWorld(WORLD_SEED);
    this.background = createBackground(WORLD_SEED);
    this.motes = new Motes(this.world, WORLD_SEED);

    const spawn = spawnPoint();
    this.player.reset(spawn.x, spawn.y);
    this.maxX = spawn.x;
    this.camera.snapTo(
      spawn.x,
      spawn.y,
      this.renderer.layout.cols,
      this.renderer.layout.rows,
      this.world,
    );
    this.input.attach(canvas);
  }

  /** Rebuilds the glyph buffer after the window has been resized. */
  resize(cssWidth: number, cssHeight: number): void {
    this.renderer.resize(cssWidth, cssHeight, window.devicePixelRatio || 1);
    this.grid = new Grid(this.renderer.layout.cols, this.renderer.layout.rows);
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastFrame = performance.now();
    const loop = (now: number) => {
      if (!this.running) return;
      const dt = Math.min(0.1, (now - this.lastFrame) / 1000);
      this.lastFrame = now;
      this.accumulator += dt;
      let steps = 0;
      while (this.accumulator >= FIXED_DT && steps < MAX_STEPS) {
        this.step(FIXED_DT);
        this.accumulator -= FIXED_DT;
        steps++;
      }
      if (steps === MAX_STEPS) this.accumulator = 0;
      this.render();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  stop(): void {
    this.running = false;
  }

  /** One fixed simulation step. */
  step(dt: number): void {
    this.input.update();
    this.time += dt;
    this.elapsed += dt;
    this.fade = Math.min(1, this.fade + dt * 1.6);
    this.flash = Math.max(0, this.flash - dt * 2.6);
    this.squash = Math.max(0, this.squash - dt * 5.5);

    const input = this.input;
    const wasOnGround = this.player.onGround;
    this.player.update(
      dt,
      {
        left: input.left,
        right: input.right,
        jump: input.jump,
        jumpPressed: input.jumpPressed,
        sprint: input.sprint,
      },
      this.world,
    );

    if (!this.started && (Math.abs(this.player.vx) > 0.5 || !this.player.onGround)) {
      this.started = true;
    }

    if (this.player.justLanded && !wasOnGround) {
      const impact = clamp(Math.abs(this.player.vy) / 40, 0.1, 1);
      this.camera.addShake(impact * 0.5);
      this.squash = impact;
      this.particles.dust(this.player.x, this.player.y, 4 + Math.round(impact * 6), -this.player.facing);
    }

    // Collect motes.
    const collected = this.motes.check(this.player);
    if (collected > 0) {
      this.score += collected * 100;
      this.particles.burst(this.player.x, this.player.y - 3, 14, C.GOLD, 7);
      this.flash = 0.28;
      this.flashColor = [1, 0.85, 0.5];
      this.camera.addShake(0.18);
    }

    // Distance based score.
    if (this.player.x > this.maxX) {
      const gained = this.player.x - this.maxX;
      this.maxX = this.player.x;
      this.distance = Math.floor(this.maxX);
      this.score += Math.floor(gained);
    }

    this.particles.update(dt);
    updateBackground(this.background, this.time);

    this.camera.update(
      dt,
      this.player.x,
      this.player.y,
      this.renderer.layout.cols,
      this.renderer.layout.rows,
      this.world,
      this.player.facing,
    );
  }

  /** Builds the frame and hands it to the renderer. */
  render(): void {
    const { cols, rows } = this.renderer.layout;
    if (this.grid.cols !== cols || this.grid.rows !== rows) {
      this.grid = new Grid(cols, rows);
    }

    composeScene(this.grid, this.world, this.camera, this.background);
    drawHud(this.grid, {
      score: this.score,
      distance: this.distance,
      motes: this.motes.list.length - this.motes.remaining,
      motesTotal: this.motes.list.length,
      elapsed: this.elapsed,
      started: this.started,
    });

    // Sprites are drawn in screen space, so they need the camera offset.
    const camX = this.camera.x + this.camera.shakeX;
    const camY = this.camera.y + this.camera.shakeY;

    this.instances.length = 0;
    this.motes.collect(this.instances, this.time, camX, camY);
    this.particles.collect(this.instances, camX, camY);
    this.collectPlayer(camX, camY);

    this.renderer.uploadGrid(this.grid);

    const params: PostParams = {
      ...DEFAULT_POST,
      time: this.time,
      bloom: DEFAULT_POST.bloom + this.flash * 0.8,
      flash: this.flash,
      flashColor: this.flashColor,
      fade: this.fade,
    };
    this.renderer.render(this.instances, params);
  }

  private collectPlayer(camX: number, camY: number): void {
    const player = this.player;
    let sprite = PLAYER_IDLE;
    let bob = 0;

    if (player.state === 'run') {
      const index = Math.floor(player.animTime / WALK_FRAME_TIME) % PLAYER_WALK_CYCLE.length;
      const frame = PLAYER_WALK_CYCLE[index];
      sprite = frame.sprite;
      bob = frame.offsetY;
    } else if (player.state === 'jump') {
      sprite = PLAYER_JUMP;
    } else if (player.state === 'fall') {
      sprite = PLAYER_FALL;
    }

    const x = player.x - camX - sprite.width / 2;
    const y = player.y - camY - sprite.height + bob;

    const squash = this.squash;
    pushSprite(this.instances, sprite, x, y, {
      flipX: player.facing < 0,
      glow: 0.12,
      rowOffset:
        squash > 0 ? (row: number) => (row < sprite.height - 1 ? squash * 0.9 : 0) : undefined,
    });
  }
}
