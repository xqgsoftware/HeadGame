import {expect,it} from 'vitest';
import {BreakerGame} from '../src/game/breaker';
import {PHYSICS_STEP} from '../src/game/clock';
import type {PaddleInput} from '../src/input/control';
it('can clear three successive levels using only paddle input with all normal drops enabled',()=>{
 const input:PaddleInput={source:'mouse',active:true,position:{x:480,y:340},width:136};
 const game=new BreakerGame({width:960,height:540},input);
 const fold=(x:number)=>{const span=944,period=span*2,u=((x-8)%period+period)%period;return 8+(u>span?period-u:u);};
 const cleared=new Set<number>();
 let count=0;
 for(;count<60*600&&cleared.size<3;count++){
  if(game.state==='won')cleared.add(game.level);
  const factor=game.effects.slow>0?.65:1,plane=326;
  const candidates=game.balls.map(b=>({ball:b,time:b.vy>0?(plane-b.y)/(b.vy*factor):Infinity})).filter(c=>c.time>=0);
  candidates.sort((a,b)=>a.time-b.time);
  const ball=candidates[0]?.ball??game.ball,time=candidates[0]?.time??0;
  const x=fold(ball.x+ball.vx*factor*(Number.isFinite(time)?time:0));
  const targets=game.bricks.filter(b=>b.alive).sort((a,b)=>Math.abs(a.x+a.width/2-x)-Math.abs(b.x+b.width/2-x));
  const target=targets[0],half=game.effectiveWidth(input.width)/2;
  const angle=target?Math.max(-Math.PI/3,Math.min(Math.PI/3,Math.atan2(target.x+target.width/2-x,plane-(target.y+target.height/2)))):0;
  input.position={x:Math.max(half,Math.min(960-half,x-angle/(65*Math.PI/180)*half)),y:340};
  game.step(PHYSICS_STEP,input);
 }
 expect(cleared.size,JSON.stringify({level:game.level,remaining:game.remaining,ball:game.ball,bricks:game.bricks.filter(b=>b.alive),seconds:count/60})).toBe(3);
 expect(game.score).toBeGreaterThan(3000);
});
