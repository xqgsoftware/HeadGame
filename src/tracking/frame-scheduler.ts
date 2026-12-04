const INTERVAL = 1000 / 30;

// Consume only the newest decoded camera frame; never queue old frames.
export class DetectionScheduler {
  private callback: number | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private generation = 0;
  private lastStart = -Infinity;
  constructor(private video: HTMLVideoElement, private consume: () => void) {}

  schedule(): void {
    this.cancel();
    const generation = this.generation;
    const run = () => {
      if (generation !== this.generation) return;
      this.callback = null; this.timer = null;
      this.lastStart = performance.now();
      this.consume();
    };
    if (typeof this.video.requestVideoFrameCallback === 'function') {
      this.callback = this.video.requestVideoFrameCallback(run);
    } else {
      // Include inference time in the interval instead of adding idle time to it.
      this.timer = setTimeout(run, Math.max(4, INTERVAL - (performance.now() - this.lastStart)));
    }
  }
  cancel(): void {
    this.generation++;
    if (this.callback !== null) this.video.cancelVideoFrameCallback(this.callback);
    if (this.timer !== null) clearTimeout(this.timer);
    this.callback = null; this.timer = null;
  }
}
