import { Game } from './game/game';

function boot(): void {
  const canvas = document.getElementById('game') as HTMLCanvasElement | null;
  const app = document.getElementById('app');
  if (!canvas || !app) throw new Error('Missing game elements');

  let game: Game;
  try {
    game = new Game(canvas);
  } catch (error) {
    showError(app, error instanceof Error ? error.message : String(error));
    return;
  }

  const fit = () => {
    const rect = app.getBoundingClientRect();
    const width = Math.max(320, Math.round(rect.width));
    const height = Math.max(240, Math.round(rect.height));
    game.resize(width, height);
  };

  fit();
  game.start();

  window.addEventListener('resize', fit);
  window.addEventListener('orientationchange', () => setTimeout(fit, 120));
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', fit);
  }

  // Reveal the on-screen controls as soon as a touch happens.
  const controls = document.getElementById('touch-controls');
  const reveal = () => {
    if (controls) controls.classList.add('is-visible');
  };
  window.addEventListener('touchstart', reveal, { passive: true, once: true });
  if (window.matchMedia('(pointer: coarse)').matches) reveal();

  // Expose the game for debugging in the console.
  (window as unknown as { vet?: Game }).vet = game;
}

function showError(app: HTMLElement, message: string): void {
  const box = document.createElement('pre');
  box.textContent = `VET failed to start:\n${message}`;
  box.style.cssText =
    'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;' +
    'padding:2rem;color:#ff7b86;font-family:monospace;white-space:pre-wrap;text-align:center;';
  app.appendChild(box);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
