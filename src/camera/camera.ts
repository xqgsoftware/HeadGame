export function cameraError(error: unknown): string {
  const name = error instanceof Error || error instanceof DOMException ? error.name : '';
  switch (name) {
    case 'NotAllowedError': return 'Camera access was denied. Allow it in your browser settings, then try again. Mouse mode is also available.';
    case 'NotFoundError': return 'No camera was found. Connect a camera or use mouse mode.';
    case 'NotReadableError': return 'The camera could not start. Close other apps using it and try again.';
    case 'OverconstrainedError': return 'That camera or resolution is unavailable. Try the default camera or 640 × 480.';
    case 'SecurityError': return 'Camera access is blocked by this browser or page settings.';
    default: return 'The camera could not start. Check its connection and browser permissions, then try again.';
  }
}
export class CameraSession {
  private generation = 0;
  private stream: MediaStream | null = null;
  constructor(private video: HTMLVideoElement, private ended: () => void) {}
  async start(deviceId: string, resolution: string): Promise<boolean> {
    this.stop();
    const generation = this.generation;
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      throw new Error('Camera access needs HTTPS or localhost and a browser that supports webcams.');
    }
    const [width, height] = resolution === '720' ? [1280, 720] : [640, 480];
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { width: { ideal: width }, height: { ideal: height }, frameRate: { ideal: 30, max: 30 },
        ...(deviceId ? { deviceId: { exact: deviceId } } : { facingMode: 'user' }) },
    });
    if (generation !== this.generation) { stream.getTracks().forEach(track => track.stop()); return false; }
    this.stream = stream;
    for (const track of stream.getVideoTracks()) track.addEventListener('ended', () => { if (generation === this.generation) this.ended(); }, { once: true });
    this.video.srcObject = stream;
    try {
      await this.video.play();
    } catch (error) {
      if (generation !== this.generation) return false;
      this.stop();
      throw error;
    }
    return generation === this.generation;
  }
  stop(): void {
    this.generation++;
    this.stream?.getTracks().forEach(track => track.stop());
    this.stream = null;
    this.video.pause();
    this.video.srcObject = null;
  }
  get active(): boolean { return this.stream?.getVideoTracks().some(track => track.readyState === 'live') ?? false; }
  get deviceId(): string { return this.stream?.getVideoTracks()[0]?.getSettings().deviceId ?? ''; }
}
