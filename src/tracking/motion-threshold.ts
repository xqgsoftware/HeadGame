import type { Point } from './geometry';

// Compare with the last ACCEPTED point, so small intentional movements accumulate.
// This is a dead zone, not interpolation or temporal smoothing.
export class MotionThreshold {
  private accepted: Point | null = null;
  update(point: Point, threshold: number): Point {
    if (!this.accepted || Math.hypot(point.x - this.accepted.x, point.y - this.accepted.y) >= Math.max(0, threshold)) {
      this.accepted = { ...point };
    }
    return this.accepted;
  }
  reset(): void { this.accepted = null; }
}
