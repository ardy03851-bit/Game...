/**
 * Input handling: keyboard, touch buttons and gamepads are merged into a
 * single simple state so the game logic never has to care where a command
 * came from.
 */
export class Input {
  left = false;
  right = false;
  jump = false;
  sprint = false;
  /** True for exactly one frame when the jump button goes down. */
  jumpPressed = false;

  private leftSources = new Set<string>();
  private rightSources = new Set<string>();
  private jumpSources = new Set<string>();
  private sprintSources = new Set<string>();
  private jumpWasDown = false;
  private touchActive = false;
  /** Which button each active touch pointer is holding. */
  private pointers = new Map<number, { action: string; button: HTMLElement }>();

  /** True once the player has touched the screen (used to reveal touch UI). */
  get usingTouch(): boolean {
    return this.touchActive;
  }

  attach(target: HTMLElement, root: Document | HTMLElement = document): void {
    if (typeof window === 'undefined') return;
    window.addEventListener('keydown', (event) => {
      if (event.repeat) return;
      const key = event.code;
      if (this.handleKey(key, true)) event.preventDefault();
    });
    window.addEventListener('keyup', (event) => {
      const key = event.code;
      if (this.handleKey(key, false)) event.preventDefault();
    });
    window.addEventListener('blur', () => this.releaseAll());

    root.addEventListener('pointerdown', (raw) => {
      const event = raw as PointerEvent;
      const button = (event.target as HTMLElement | null)?.closest?.('[data-action]') as
        | HTMLElement
        | null;
      if (!button) return;
      const action = button.getAttribute('data-action');
      if (!action) return;
      this.touchActive = true;
      event.preventDefault();
      this.pointers.set(event.pointerId, { action, button });
      this.setSource(action, 'touch', true);
      button.classList.add('is-pressed');
    });
    const end = (raw: Event) => {
      const event = raw as PointerEvent;
      const pressed = this.pointers.get(event.pointerId);
      if (!pressed) return;
      this.pointers.delete(event.pointerId);
      pressed.button.classList.remove('is-pressed');
      // Only release the action when no other finger holds it.
      for (const entry of this.pointers.values()) {
        if (entry.action === pressed.action) return;
      }
      this.setSource(pressed.action, 'touch', false);
    };
    root.addEventListener('pointerup', end);
    root.addEventListener('pointercancel', end);
    window.addEventListener('blur', () => {
      for (const entry of this.pointers.values()) {
        entry.button.classList.remove('is-pressed');
      }
      this.pointers.clear();
    });

    // Any touch anywhere reveals the on-screen controls.
    target.addEventListener(
      'touchstart',
      () => {
        this.touchActive = true;
      },
      { passive: true },
    );
  }

  private handleKey(code: string, down: boolean): boolean {
    switch (code) {
      case 'ArrowLeft':
      case 'KeyA':
        this.setSource('left', 'key', down);
        return true;
      case 'ArrowRight':
      case 'KeyD':
        this.setSource('right', 'key', down);
        return true;
      case 'Space':
      case 'ArrowUp':
      case 'KeyW':
      case 'KeyZ':
      case 'KeyJ':
        this.setSource('jump', 'key', down);
        return true;
      case 'ShiftLeft':
      case 'ShiftRight':
        this.setSource('sprint', 'key', down);
        return true;
      default:
        return false;
    }
  }

  private setSource(action: string | null, source: string, down: boolean): void {
    const set = this.sourceFor(action);
    if (!set) return;
    if (down) set.add(source);
    else set.delete(source);
    this.refresh();
  }

  private sourceFor(action: string | null): Set<string> | null {
    switch (action) {
      case 'left':
        return this.leftSources;
      case 'right':
        return this.rightSources;
      case 'jump':
        return this.jumpSources;
      case 'sprint':
        return this.sprintSources;
      default:
        return null;
    }
  }

  private refresh(): void {
    this.left = this.leftSources.size > 0;
    this.right = this.rightSources.size > 0;
    this.jump = this.jumpSources.size > 0;
    this.sprint = this.sprintSources.size > 0;
  }

  private releaseAll(): void {
    this.leftSources.clear();
    this.rightSources.clear();
    this.jumpSources.clear();
    this.sprintSources.clear();
    this.refresh();
  }

  /** Polls the gamepad and folds the jump edge. Call once per frame. */
  update(): void {
    const pads =
      typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
    let padLeft = false;
    let padRight = false;
    let padJump = false;
    for (const pad of pads) {
      if (!pad) continue;
      const axis = pad.axes[0] ?? 0;
      if (axis < -0.4 || pad.buttons[14]?.pressed) padLeft = true;
      if (axis > 0.4 || pad.buttons[15]?.pressed) padRight = true;
      if (pad.buttons[0]?.pressed || pad.buttons[1]?.pressed) padJump = true;
      break;
    }
    if (padLeft) this.leftSources.add('pad');
    else this.leftSources.delete('pad');
    if (padRight) this.rightSources.add('pad');
    else this.rightSources.delete('pad');
    if (padJump) this.jumpSources.add('pad');
    else this.jumpSources.delete('pad');
    this.refresh();

    this.jumpPressed = this.jump && !this.jumpWasDown;
    this.jumpWasDown = this.jump;
  }
}
