export class Clock {
  private last: number | null = null;

  tick(nowMs: number): { dt: number; time: number } {
    const time = nowMs / 1000;
    if (this.last === null) {
      this.last = nowMs;
      return { dt: 0, time };
    }
    const dt = Math.min(0.05, Math.max(0, (nowMs - this.last) / 1000));
    this.last = nowMs;
    return { dt, time };
  }
}
