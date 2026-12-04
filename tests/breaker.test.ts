import {describe,expect,it} from 'vitest';
import {BreakerGame} from '../src/game/breaker';
import {PHYSICS_STEP} from '../src/game/clock';
import type {PaddleInput} from '../src/input/control';
const paddle=(x=480,y=400):PaddleInput=>({source:'mouse',active:true,position:{x,y},width:136});
function fixture(x=480,y=400){
  const input=paddle(x,y),game=new BreakerGame({width:960,height:540},input);
  game.state='playing';
  game.bricks=[{id:99,row:0,x:900,y:20,width:30,height:20,alive:true}];
  return {game,input};
}
function steps(game:BreakerGame,input:PaddleInput,count:number):void{for(let i=0;i<count;i++)game.step(PHYSICS_STEP,input);}
describe('core gameplay',()=>{
  it('creates one 21-brick level and launches automatically after three active seconds',()=>{
    const input=paddle(),game=new BreakerGame({width:960,height:540},input);
    expect(game.remaining).toBe(21);steps(game,input,179);expect(game.state).toBe('serve');
    game.step(PHYSICS_STEP,input);expect(game.state).toBe('playing');expect(game.ball.vy).toBeLessThan(0);
  });
  it('keeps the serve out of the brick field even with a high paddle',()=>{
    const input=paddle(480,70),game=new BreakerGame({width:960,height:540},input);
    expect(game.ball.y-game.ball.radius).toBeGreaterThan(148);
  });
  it.each([-50,0,50])('uses the impact offset %i for the rebound angle',(offset)=>{
    const {game,input}=fixture();game.ball={x:480+offset,y:382,vx:0,vy:300,radius:8};
    game.step(PHYSICS_STEP,input);
    expect(game.returns).toBe(1);expect(game.ball.vy).toBeLessThan(0);
    expect(Math.sign(game.ball.vx)).toBe(Math.sign(offset));
    expect(Math.hypot(game.ball.vx,game.ball.vy)).toBeCloseTo(306);
  });
  it('registers a fast horizontal paddle that passes under the ball between endpoints',()=>{
    const {game}=fixture(300,340);game.ball={x:480,y:322,vx:0,vy:300,radius:8};
    game.step(PHYSICS_STEP,paddle(600,340));
    expect(game.returns).toBe(1);expect(game.ball.vy).toBeLessThan(0);
  });
  it('handles a fast upward paddle without giving the ball an unbounded speed',()=>{
    const {game}=fixture(480,450);game.ball={x:480,y:350,vx:0,vy:300,radius:8};
    game.step(PHYSICS_STEP,paddle(480,300));
    expect(game.returns).toBe(1);expect(game.ball.vy).toBeLessThan(0);
    expect(Math.hypot(game.ball.vx,game.ball.vy)).toBeLessThanOrEqual(440);
  });
  it('allows an upward ball to pass the paddle from below',()=>{
    const {game,input}=fixture();game.ball={x:480,y:420,vx:0,vy:-600,radius:8};game.speed=600;
    steps(game,input,4);expect(game.returns).toBe(0);expect(game.ball.vy).toBeLessThan(0);
  });
  it('does not register repeated contacts while moving away from a paddle',()=>{
    const {game,input}=fixture();game.ball={x:480,y:382,vx:0,vy:300,radius:8};
    steps(game,input,12);expect(game.returns).toBe(1);
  });
  it('destroys a brick crossed at high speed',()=>{
    const {game,input}=fixture();game.bricks.push({id:1,row:0,x:400,y:100,width:94,height:26,alive:true});
    game.ball={x:440,y:180,vx:0,vy:-6000,radius:8};game.speed=6000;
    game.step(PHYSICS_STEP,input);
    expect(game.bricks[1]?.alive).toBe(false);expect(game.ball.vy).toBeGreaterThan(0);expect(game.remaining).toBe(1);
  });
  it('resolves two bricks on a seam as one bounce, without cancelling the reflection',()=>{
    const {game,input}=fixture();game.bricks.push(
      {id:1,row:0,x:400,y:200,width:80,height:20,alive:true},
      {id:2,row:0,x:480,y:200,width:80,height:20,alive:true});
    game.ball={x:480,y:230,vx:0,vy:-600,radius:8};game.speed=600;
    game.step(PHYSICS_STEP,input);
    expect(game.remaining).toBe(1);expect(game.ball.vy).toBeGreaterThan(0);
  });
  it('handles a simultaneous ceiling and side-wall corner contact',()=>{
    const {game,input}=fixture();game.ball={x:10,y:10,vx:-300,vy:-300,radius:8};game.speed=Math.hypot(300,300);
    game.step(PHYSICS_STEP,input);
    expect(game.ball.x).toBeGreaterThanOrEqual(8);expect(game.ball.y).toBeGreaterThanOrEqual(8);
    expect(game.ball.vx).toBeGreaterThan(0);expect(game.ball.vy).toBeGreaterThan(0);
  });
  it('prevents an endless nearly horizontal ball after a collision',()=>{
    const {game,input}=fixture();game.ball={x:950,y:300,vx:300,vy:.001,radius:8};
    game.step(PHYSICS_STEP,input);expect(Math.abs(game.ball.vy)).toBeGreaterThanOrEqual(game.speed*.35-.0001);
  });
  it('automatically starts another attempt after a miss without resetting bricks',()=>{
    const {game,input}=fixture();game.ball={x:200,y:550,vx:0,vy:300,radius:8};
    game.step(PHYSICS_STEP,input);expect(game.state).toBe('serve');expect(game.misses).toBe(1);expect(game.remaining).toBe(1);
    steps(game,input,180);expect(game.state).toBe('playing');
  });
  it('recognizes the last brick and automatically offers the next level',()=>{
    const {game,input}=fixture();game.bricks=[{id:1,row:0,x:400,y:200,width:80,height:20,alive:true}];
    game.ball={x:440,y:230,vx:0,vy:-600,radius:8};game.speed=600;
    game.step(PHYSICS_STEP,input);expect(game.state).toBe('won');expect(game.remaining).toBe(0);
    steps(game,input,181);expect(game.state).toBe('serve');expect(game.level).toBe(2);expect(game.remaining).toBe(24);
  });
  it('restarts all round state explicitly',()=>{
    const {game,input}=fixture();game.misses=3;game.returns=8;game.speed=430;
    game.restart(input);expect(game.remaining).toBe(21);expect(game.returns).toBe(0);expect(game.misses).toBe(0);expect(game.speed).toBe(300);
  });
  it('uses the actual 4:3 board height for the lower boundary',()=>{
    const input=paddle(480,600),game=new BreakerGame({width:960,height:720},input);
    game.state='playing';game.ball={x:100,y:600,vx:0,vy:300,radius:8};
    game.step(PHYSICS_STEP,input);expect(game.state).toBe('playing');
    game.ball.y=730;game.step(PHYSICS_STEP,input);expect(game.state).toBe('serve');
  });
  it('can synchronize a paused paddle without moving an already launched ball',()=>{
    const {game}=fixture();game.ball={x:100,y:250,vx:150,vy:250,radius:8};
    const before={...game.ball};game.syncPaddle(paddle(800,300));expect(game.ball).toEqual(before);
  });
  it('keeps speed bounded through many moving-paddle steps',()=>{
    const {game}=fixture();game.ball={x:480,y:250,vx:108,vy:280,radius:8};
    for(let i=0;i<1800;i++){
      const input=paddle(480+300*Math.sin(i*.05),350+90*Math.sin(i*.03));
      game.step(PHYSICS_STEP,input);
      expect(Number.isFinite(game.ball.x+game.ball.y+game.ball.vx+game.ball.vy)).toBe(true);
      expect(game.ball.x).toBeGreaterThanOrEqual(8);expect(game.ball.x).toBeLessThanOrEqual(952);
      if(game.state==='playing')expect(Math.hypot(game.ball.vx,game.ball.vy)).toBeLessThanOrEqual(440.001);
    }
  });
});
