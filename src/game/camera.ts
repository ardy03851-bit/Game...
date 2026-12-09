import { CAMERA_REST_Y } from '../core/constants';
import { clamp, damp } from '../core/math';
import type { World } from './world';

export class Camera {
  /** Left edge of the view, in world cells. */
  x = 0;
  /** Top edge of the view, in world cells. */
  y = CAMERA_REST_Y;

  shakeX = 0;
  shakeY = 0;

  private shake = 0;
  private lookAhead = 0;

  snapTo(
    targetX: number,
    targetY: number,
    viewCols: number,
    viewRows: number,
    world?: World,
  ): void {
    this.x = targetX - viewCols * 0.42;
    if (world) this.x = clamp(this.x, 0, Math.max(0, world.cols - viewCols));
    this.y = clamp(targetY - viewRows * 0.7, CAMERA_REST_Y - 5, CAMERA_REST_Y + 2);
  }

  addShake(amount: number): void {
    this.shake = Math.min(1.2, this.shake + amount);
  }

  update(
    dt: number,
    targetX: number,
    targetY: number,
    viewCols: number,
    viewRows: number,
    world: World,
    facing: number,
  ): void {
    // Look slightly ahead of the direction of travel.
    const desiredLookAhead = facing * viewCols * 0.06;
    this.lookAhead = damp(this.lookAhead, desiredLookAhead, 2.2, dt);

    const desiredX = targetX - viewCols * 0.42 + this.lookAhead;
    this.x = damp(this.x, desiredX, 6.5, dt);

    const desiredY = targetY - viewRows * 0.7;
    const minY = CAMERA_REST_Y - 5;
    const maxY = CAMERA_REST_Y + 2;
    this.y = damp(this.y, clamp(desiredY, minY, maxY), 4.5, dt);

    // Keep the camera inside the world.
    const maxX = Math.max(0, world.cols - viewCols);
    this.x = clamp(this.x, 0, maxX);
    this.y = clamp(this.y, -4, world.rows - viewRows);

    // Screen shake.
    if (this.shake > 0.0005) {
      const amount = this.shake * this.shake * 2.2;
      this.shakeX = (Math.random() * 2 - 1) * amount;
      this.shakeY = (Math.random() * 2 - 1) * amount * 0.6;
      this.shake = Math.max(0, this.shake - dt * 3.4);
    } else {
      this.shake = 0;
      this.shakeX = 0;
      this.shakeY = 0;
    }
  }
}
