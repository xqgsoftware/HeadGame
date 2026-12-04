import {describe,expect,it} from 'vitest';
import {assistedPoint,calibrationHint,cameraToBoard,headPoint} from '../src/tracking/geometry';
import type {Face} from '../src/tracking/geometry';
import {MotionThreshold} from '../src/tracking/motion-threshold';
import {Presence} from '../src/tracking/presence';

describe('mirrored camera geometry', () => {
  it('uses the entire 4:3 camera frame as the entire playfield', () => {
    expect(cameraToBoard({x:0,y:0},640,480)).toEqual({x:960,y:0});
    expect(cameraToBoard({x:1,y:1},640,480)).toEqual({x:0,y:720});
  });
  it('maps 720p into the full board and mirrors horizontal movement only', () => {
    expect(cameraToBoard({x:0.25,y:0.4},1280,720)).toEqual({x:720,y:216});
  });
  it('places the paddle at the lower edge of the face on the chin', () => {
    const face:Face={x:0.4,y:0.6,width:0.2,height:0.2,confidence:0.95};
    const p=headPoint(face,1280,720);
    expect(p.x).toBe(480); expect(p.y).toBeCloseTo((0.6+0.2)*540);
  });
  it('keeps 1x input attached to its raw point regardless of calibration anchor', () => {
    expect(assistedPoint({x:300,y:400},{x:500,y:300},1,136)).toEqual({x:300,y:400});
  });
  it('amplifies motion around the calibrated anchor and bounds the paddle', () => {
    expect(assistedPoint({x:600,y:400},{x:500,y:300},1.5,136)).toEqual({x:650,y:450});
    expect(assistedPoint({x:2000,y:-100},{x:500,y:300},2,136)).toEqual({x:892,y:6});
  });
  it('rejects missing faces, multiple players, unsuitable distance and an off-center calibration position', () => {
    const face:Face={x:.4,y:.6,width:.2,height:.2,confidence:.9};
    expect(calibrationHint(null,null,0)).toMatch(/Face the camera/);
    expect(calibrationHint(face,{x:480,y:300},2)).toMatch(/One player/);
    expect(calibrationHint({...face,height:.03},{x:480,y:300},1)).toMatch(/closer/);
    expect(calibrationHint({...face,height:.6},{x:480,y:300},1)).toMatch(/farther/);
    expect(calibrationHint(face,{x:480,y:20},1)).toMatch(/middle/);
    expect(calibrationHint(face,{x:480,y:300},1)).toBe('');
  });
});
describe('simple pixel threshold', () => {
  it('accepts the first sample, suppresses jitter and accumulates small moves', () => {
    const gate=new MotionThreshold();
    expect(gate.update({x:100,y:100},6)).toEqual({x:100,y:100});
    expect(gate.update({x:102,y:100},6)).toEqual({x:100,y:100});
    expect(gate.update({x:104,y:100},6)).toEqual({x:100,y:100});
    expect(gate.update({x:106,y:100},6)).toEqual({x:106,y:100});
  });
  it('uses distance in both axes and passes larger movements immediately', () => {
    const gate=new MotionThreshold(); gate.update({x:0,y:0},5);
    expect(gate.update({x:3,y:4},5)).toEqual({x:3,y:4});
    expect(gate.update({x:100,y:70},5)).toEqual({x:100,y:70});
  });
  it('supports zero threshold and reset after recalibration', () => {
    const gate=new MotionThreshold(); gate.update({x:10,y:10},20);
    expect(gate.update({x:11,y:11},0)).toEqual({x:11,y:11});
    gate.reset(); expect(gate.update({x:12,y:12},20)).toEqual({x:12,y:12});
  });
});
describe('simulated tracking loss and recovery', () => {
  it('requires stable acquisition before becoming ready', () => {
    const gate=new Presence();
    expect(gate.update(false,0)).toBe('searching');
    expect(gate.update(true,10)).toBe('recovering');
    expect(gate.update(true,1300)).toBe('recovering');
    expect(gate.update(true,1310)).toBe('ready');
  });
  it('tolerates a brief missing sample but pauses after 300ms', () => {
    const gate=new Presence(); gate.update(true,0); gate.update(true,1300);
    expect(gate.update(false,1450)).toBe('grace');
    expect(gate.update(false,1601)).toBe('lost');
    expect(gate.update(true,1700)).toBe('recovering');
    expect(gate.update(true,3000)).toBe('ready');
  });
  it('does not resume on a single flickering detection', () => {
    const gate=new Presence(); gate.update(true,0); gate.update(false,500);
    expect(gate.update(true,1000)).toBe('recovering');
    expect(gate.update(true,1300)).toBe('recovering');
    gate.reset(); expect(gate.state).toBe('searching');
  });
});

it('keeps the last paddle input active only during the short dropout grace period', () => {
  const gate=new Presence();
  expect(gate.active).toBe(false);
  gate.update(true,0); gate.update(true,1300);
  expect(gate.active).toBe(true);
  gate.update(false,1450); expect(gate.active).toBe(true);
  gate.update(false,1650); expect(gate.active).toBe(false);
  gate.update(true,1700); expect(gate.active).toBe(false);
});
it('uses the full camera height for movement assistance and bounds', () => {
  const board={width:960,height:720};
  expect(assistedPoint({x:480,y:650},{x:480,y:360},1,136,board)).toEqual({x:480,y:650});
  expect(assistedPoint({x:480,y:900},{x:480,y:360},1,136,board)).toEqual({x:480,y:714});
});
it('allows calibration with a small distant face occupying 6 percent of the frame height',()=>{
  expect(calibrationHint({x:.47,y:.55,width:.04,height:.06,confidence:.8},{x:480,y:330},1)).toBe('');
});
