import {describe,expect,it} from 'vitest';
import {SimulationClock,PHYSICS_STEP} from '../src/game/clock';
describe('independent fixed physics clock',()=>{
  it.each([30,60,144])('runs 60 physics steps per second on a %i Hz rendering clock',rate=>{
    const clock=new SimulationClock();let steps=0;clock.advance(0,true,()=>steps++);
    for(let i=1;i<=rate;i++)clock.advance(i*1000/rate,true,dt=>{expect(dt).toBe(PHYSICS_STEP);steps++;});
    expect(steps).toBe(60);
  });
  it('does not accumulate game time while tracking or manual pause is active',()=>{
    const clock=new SimulationClock();let count=0;const step=()=>count++;
    clock.advance(0,true,step);clock.advance(10000,false,step);clock.advance(10016,true,step);
    expect(count).toBe(0);clock.advance(10034,true,step);expect(count).toBe(2);
  });
  it('caps catch-up work after an unexpectedly large frame gap',()=>{
    const clock=new SimulationClock();let count=0;const step=()=>count++;
    clock.advance(0,true,step);clock.advance(10000,true,step);expect(count).toBe(6);
    clock.advance(10001,true,step);expect(count).toBe(6);
  });
  it('resets cleanly when returning from a hidden tab',()=>{
    const clock=new SimulationClock();let count=0;
    clock.advance(0,true,()=>count++);clock.reset();clock.advance(100000,true,()=>count++);expect(count).toBe(0);
  });
});
