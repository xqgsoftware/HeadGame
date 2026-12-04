import {afterEach,describe,expect,it,vi} from 'vitest';
import {DetectionScheduler} from '../src/tracking/frame-scheduler';

afterEach(()=>vi.useRealTimers());
describe('fresh camera frame scheduling',()=>{
  it('runs on new video frames without adding a timer',()=>{
    vi.useFakeTimers();
    let callback!:()=>void;
    const video={requestVideoFrameCallback:vi.fn(fn=>{callback=fn;return 7;}),cancelVideoFrameCallback:vi.fn()} as unknown as HTMLVideoElement;
    const consume=vi.fn(),scheduler=new DetectionScheduler(video,consume);
    scheduler.schedule();expect(vi.getTimerCount()).toBe(0);
    expect(consume).not.toHaveBeenCalled();callback();expect(consume).toHaveBeenCalledOnce();
  });
  it('invalidates an already queued frame callback after cancellation',()=>{
    let callback!:()=>void;
    const cancel=vi.fn(),video={requestVideoFrameCallback:vi.fn(fn=>{callback=fn;return 7;}),cancelVideoFrameCallback:cancel} as unknown as HTMLVideoElement;
    const consume=vi.fn(),scheduler=new DetectionScheduler(video,consume);
    scheduler.schedule();scheduler.cancel();callback();
    expect(cancel).toHaveBeenCalledWith(7);expect(consume).not.toHaveBeenCalled();
  });
  it('subtracts inference time from the fallback interval',()=>{
    vi.useFakeTimers();
    const video={} as HTMLVideoElement, consume=vi.fn(),scheduler=new DetectionScheduler(video,consume);
    scheduler.schedule();vi.advanceTimersByTime(4);expect(consume).toHaveBeenCalledTimes(1);
    // Simulate 20ms of processing before the consumer schedules the next sample.
    vi.advanceTimersByTime(20);scheduler.schedule();
    vi.advanceTimersByTime(14);expect(consume).toHaveBeenCalledTimes(2);
  });
  it('cancels the fallback timer when a camera session stops',()=>{
    vi.useFakeTimers();
    const consume=vi.fn(),scheduler=new DetectionScheduler({} as HTMLVideoElement,consume);
    scheduler.schedule();scheduler.cancel();vi.runAllTimers();
    expect(consume).not.toHaveBeenCalled();
  });
});
