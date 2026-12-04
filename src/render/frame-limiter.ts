export const MAX_RENDER_FPS = 30;
// Browser frame timestamps are often rounded to 0.1ms. Without this tolerance,
// a nominal 33.3ms interval misses 30 FPS and unnecessarily waits another vsync.
const CLOCK_TOLERANCE_MS = 0.1;

export class FrameLimiter {
  private lastFrame: number | undefined;
  shouldRender(timestamp: number): boolean {
    const interval = 1000 / MAX_RENDER_FPS;
    if (this.lastFrame !== undefined && timestamp - this.lastFrame < interval - CLOCK_TOLERANCE_MS) return false;
    this.lastFrame = timestamp;
    return true;
  }
  reset(): void { this.lastFrame = undefined; }
}
