import { describe, expect, it } from 'vitest';
import { FrameLimiter } from '../src/render/frame-limiter';

describe('rendering upper limit', () => {
  it.each([60, 120, 144, 240])('does not exceed 30 frames per second on a %i Hz display', (refreshRate) => {
    const limiter = new FrameLimiter();
    const accepted: number[] = [];
    for (let frame = 0; frame < refreshRate * 10; frame++) {
      const timestamp = frame * 1000 / refreshRate;
      if (limiter.shouldRender(timestamp)) accepted.push(timestamp);
    }
    expect(accepted.length).toBeLessThanOrEqual(300);
    expect(accepted.length).toBeGreaterThanOrEqual(250);
    for (let i = 1; i < accepted.length; i++) {
      expect(accepted[i]! - accepted[i - 1]!).toBeGreaterThanOrEqual(1000 / 30 - 0.000001);
    }
  });

  it('allows slower hardware to render each available frame', () => {
    const limiter = new FrameLimiter();
    expect([0, 100, 200, 300].map(time => limiter.shouldRender(time))).toEqual([true, true, true, true]);
  });

  it('does not produce catch-up frames after a long interruption', () => {
    const limiter = new FrameLimiter();
    expect(limiter.shouldRender(0)).toBe(true);
    expect(limiter.shouldRender(10000)).toBe(true);
    expect(limiter.shouldRender(10001)).toBe(false);
  });

  it('can reset its clock after stopping', () => {
    const limiter = new FrameLimiter();
    limiter.shouldRender(10000);
    limiter.reset();
    expect(limiter.shouldRender(0)).toBe(true);
  });
});

it('keeps about 30 FPS when the browser rounds vsync timestamps to 0.1ms', () => {
  const limiter=new FrameLimiter(); let frames=0;
  for(let i=0;i<600;i++) if(limiter.shouldRender(Math.round(i*1000/60*10)/10)) frames++;
  expect(frames).toBe(300);
});