export type PresenceState = 'searching' | 'recovering' | 'ready' | 'grace' | 'lost';
export class Presence {
  private seenAt: number | null = null;
  private stableSince: number | null = null;
  private ready = false;
  state: PresenceState = 'searching';
  remaining = 0;
  update(valid: boolean, now: number): PresenceState {
    if (!valid) {
      this.stableSince = null;
      this.remaining = 0;
      if (this.ready && this.seenAt !== null && now - this.seenAt <= 300) return this.state = 'grace';
      this.ready = false;
      return this.state = this.seenAt === null ? 'searching' : 'lost';
    }
    this.seenAt = now;
    if (this.ready) return this.state = 'ready';
    this.stableSince ??= now;
    this.remaining = Math.max(0, 1300 - (now - this.stableSince));
    if (this.remaining > 0) return this.state = 'recovering';
    this.ready = true;
    return this.state = 'ready';
  }
  get active(): boolean { return this.state === 'ready' || this.state === 'grace'; }
  reset(): void {
    this.seenAt = null; this.stableSince = null; this.ready = false;
    this.state = 'searching'; this.remaining = 0;
  }
}
