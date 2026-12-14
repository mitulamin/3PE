import { Clock } from './clock.js';

export class GameLoop {
  private handle = 0;
  private stopped = true;

  start(onFrame: (dt: number, time: number) => void): void {
    const clock = new Clock();
    this.stopped = false;
    const step = (now: number) => {
      if (this.stopped) return;
      const sample = clock.tick(now);
      onFrame(sample.dt, sample.time);
      this.handle = requestAnimationFrame(step);
    };
    this.handle = requestAnimationFrame(step);
  }

  stop(): void {
    this.stopped = true;
    cancelAnimationFrame(this.handle);
  }
}
