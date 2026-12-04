import {describe,expect,it} from 'vitest';
import {sweepCircle} from '../src/game/collision';
const box={x:100,y:100,width:80,height:26};
describe('continuous ball contacts',()=>{
  it('finds a thin brick even when the ball crosses it in one step',()=>{
    const hit=sweepCircle({x:140,y:300},{x:0,y:-20000},8,box,1/60);
    expect(hit?.time).toBeCloseTo((300-134)/20000);expect(hit?.ny).toBe(1);
  });
  it.each([[{x:0,y:110},{x:1000,y:0},-1,0],[{x:250,y:110},{x:-1000,y:0},1,0],[{x:140,y:0},{x:0,y:1000},0,-1]])('detects an approaching face', (p,v,nx,ny)=>{
    const hit=sweepCircle(p,v,8,box,.3);expect(hit).not.toBeNull();expect(hit?.nx).toBe(nx);expect(hit?.ny).toBe(ny);
  });
  it('does not turn the empty space outside a rounded corner into a hit',()=>{
    expect(sweepCircle({x:91,y:90},{x:1,y:0},8,box,1)).toBeNull();
  });
  it('detects an actual corner with a unit-length diagonal normal',()=>{
    const hit=sweepCircle({x:70,y:70},{x:100,y:100},8,box,.4)!;
    expect(hit.time).toBeCloseTo((30-8/Math.sqrt(2))/100);
    expect(hit.nx).toBeCloseTo(-Math.SQRT1_2);expect(Math.hypot(hit.nx,hit.ny)).toBeCloseTo(1);
  });
  it('does not collide again when touching and moving away',()=>{
    expect(sweepCircle({x:140,y:92},{x:0,y:-300},8,box,.1)).toBeNull();
  });
  it('reports the separation depth for an initial overlap',()=>{
    const hit=sweepCircle({x:140,y:96},{x:0,y:300},8,box,.1)!;
    expect(hit.time).toBe(0);expect(hit.depth).toBe(4);expect(hit.ny).toBe(-1);
  });
});
