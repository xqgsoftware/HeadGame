import {describe,expect,it} from 'vitest';
import {BreakerGame} from '../src/game/breaker';
import {createLevel} from '../src/game/level';
import {POWER_TYPES,freshEffects} from '../src/game/powerups';
import {SimulationClock,PHYSICS_STEP} from '../src/game/clock';
import type {PaddleInput} from '../src/input/control';
import type {Brick} from '../src/game/level';
const input=(x=480,y=420):PaddleInput=>({source:'head',active:true,position:{x,y},width:136});
const brick=(id:number,x=400,y=200,hp=1):Brick=>({id,row:0,x,y,width:80,height:20,alive:true,hp,maxHp:hp});
function fixture(mode:'classic'|'challenge'='classic'){
 const control=input(),game=new BreakerGame({width:960,height:540},control,mode);
 game.state='playing';game.bricks=[brick(99,900,20)];game.ball={x:480,y:280,vx:0,vy:-300,radius:8};
 return {game,control};
}
function steps(game:BreakerGame,control:PaddleInput,count:number){
 for(let i=0;i<count;i++)game.step(PHYSICS_STEP,control);
}
function strike(game:BreakerGame,control:PaddleInput,target:Brick){
 game.ball={x:target.x+target.width/2,y:target.y+target.height+10,vx:0,vy:-300,radius:8};
 game.step(PHYSICS_STEP,control);
}
describe('M4 scoring and levels',()=>{
 it('starts with three lives, no score and level one',()=>{
  const game=new BreakerGame({width:960,height:540},input());
  expect([game.lives,game.score,game.level,game.remaining]).toEqual([3,0,1,21]);
 });
 it('awards damage points, then destruction points for a tough brick',()=>{
  const {game,control}=fixture(),target=brick(1,400,200,2);game.bricks.push(target);
  strike(game,control,target);expect(target.hp).toBe(1);expect(target.alive).toBe(true);expect(game.score).toBe(25);
  strike(game,control,target);expect(target.alive).toBe(false);expect(game.score).toBe(225);
 });
 it('counts consecutive destroys up to x5 and resets on paddle return',()=>{
  const {game,control}=fixture();
  for(let id=0;id<7;id++){const target=brick(id);game.bricks.push(target);strike(game,control,target);}
  expect(game.combo).toBe(5);expect(game.score).toBe(2500);
  game.ball={x:480,y:403,vx:0,vy:300,radius:8};game.step(PHYSICS_STEP,control);
  expect(game.combo).toBe(0);
 });
 it('expires the combo after four seconds without another destroy',()=>{
  const {game,control}=fixture();game.combo=4;game.comboTime=.01;game.step(PHYSICS_STEP,control);expect(game.combo).toBe(0);
 });
 it('adds a level-clear award and carries score/lives into a different level',()=>{
  const {game,control}=fixture();game.bricks=[brick(1)];game.lives=2;
  strike(game,control,game.bricks[0]!);
  expect(game.state).toBe('won');expect(game.score).toBe(600);
  steps(game,control,181);expect(game.level).toBe(2);expect(game.state).toBe('serve');
  expect(game.score).toBe(600);expect(game.lives).toBe(2);expect(game.speed).toBe(318);
  expect(game.bricks.some(b=>(b.hp??1)>1)).toBe(true);
 });
 it('uses five layouts, stays inside the board and caps difficulty',()=>{
  const layouts=new Set<string>();
  for(let level=1;level<=5;level++){
   const bricks=createLevel(960,level);layouts.add(JSON.stringify(bricks.map(b=>[b.x,b.y])));
   expect(bricks.length).toBeGreaterThan(15);
   for(const b of bricks){expect(b.x).toBeGreaterThan(0);expect(b.x+b.width).toBeLessThan(960);expect(b.y+b.height).toBeLessThan(230);}
  }
  expect(layouts.size).toBe(5);
  const {game}=fixture();game.level=100;expect(game.baseSpeed).toBe(420);expect(game.maxSpeed).toBe(560);
  expect(Math.max(...createLevel(960,100).map(b=>b.hp??1))).toBeLessThanOrEqual(3);
 });
});
describe('M4 lives and round state',()=>{
 it('costs only one life when all three balls leave in the same step',()=>{
  const {game,control}=fixture();game.balls=[100,400,800].map(x=>({x,y:550,vx:0,vy:300,radius:8}));
  game.step(PHYSICS_STEP,control);
  expect(game.lives).toBe(2);expect(game.misses).toBe(1);expect(game.state).toBe('serve');expect(game.balls).toHaveLength(1);
 });
 it('does not cost a life while any multiball survives',()=>{
  const {game,control}=fixture();game.balls=[{x:100,y:550,vx:0,vy:300,radius:8},{x:500,y:300,vx:100,vy:-300,radius:8}];
  game.step(PHYSICS_STEP,control);expect(game.lives).toBe(3);expect(game.balls).toHaveLength(1);expect(game.state).toBe('playing');
 });
 it('shows game over after the last life and automatically starts a clean game',()=>{
  const {game,control}=fixture();game.lives=1;game.score=1234;game.ball.y=550;game.ball.vy=300;
  game.step(PHYSICS_STEP,control);expect(game.state).toBe('gameover');expect(game.lives).toBe(0);expect(game.score).toBe(1234);
  steps(game,control,481);expect(game.state).toBe('serve');expect(game.lives).toBe(3);expect(game.score).toBe(0);
 });
 it('fully resets state after bonuses, levels and challenge play',()=>{
  const {game,control}=fixture('challenge');game.level=4;game.score=123;game.timeLeft=21;game.lives=5;
  for(const type of POWER_TYPES)game.collectPower(type,control);
  game.restart(control);
  expect([game.level,game.score,game.lives,game.timeLeft,game.combo,game.returns,game.misses]).toEqual([1,0,3,60,0,0,0]);
  expect(game.effects).toEqual(freshEffects());expect(game.drops).toEqual([]);expect(game.balls).toHaveLength(1);
  expect(game.paddle.width).toBe(136);expect(game.mode).toBe('challenge');expect(game.notice).toBe('');
 });
 it('clears temporary effects and drops on a lost life and on level completion',()=>{
  for(const clear of [false,true]){
   const {game,control}=fixture();game.collectPower('wide',control);game.collectPower('slow',control);
   game.drops=[{id:1,type:'life',x:200,y:300}];
   if(clear){game.bricks=[brick(1)];strike(game,control,game.bricks[0]!);}
   else{game.ball.y=550;game.ball.vy=300;game.step(PHYSICS_STEP,control);}
   expect(game.effects).toEqual(freshEffects());expect(game.drops).toHaveLength(0);
  }
 });
});
describe('M4 power-ups',()=>{
 it('drops all seven types in a repeatable rotation before the final brick',()=>{
  const {game,control}=fixture();
  for(let id=0;id<20;id++){const target=brick(id);game.bricks.push(target);strike(game,control,target);}
  expect(game.drops.map(d=>d.type)).toEqual([...POWER_TYPES]);
 });
 it('collects a falling capsule with the paddle',()=>{
  const {game,control}=fixture();game.drops=[{id:1,type:'wide',x:480,y:398}];
  game.step(PHYSICS_STEP,control);expect(game.effects.size).toBe('wide');expect(game.paddle.width).toBe(204);expect(game.drops).toHaveLength(0);
 });
 it('detects collection during a fast lateral head movement',()=>{
  const {game}=fixture();game.syncPaddle(input(200,420));game.drops=[{id:1,type:'life',x:480,y:405}];
  game.step(PHYSICS_STEP,input(760,420));expect(game.lives).toBe(4);expect(game.drops).toHaveLength(0);
 });
 it('removes missed drops below the actual board boundary',()=>{
  const {game,control}=fixture();game.drops=[{id:1,type:'life',x:100,y:560}];
  game.step(PHYSICS_STEP,control);expect(game.drops).toHaveLength(0);expect(game.lives).toBe(3);
 });
 it('makes size effects exclusive and refreshes instead of multiplying width',()=>{
  const {game,control}=fixture();game.collectPower('wide',control);game.effects.sizeTime=2;game.collectPower('wide',control);
  expect(game.paddle.width).toBe(204);expect(game.effects.sizeTime).toBe(12);
  game.collectPower('narrow',control);expect(game.effects.size).toBe('narrow');expect(game.paddle.width).toBeCloseTo(95.2);
  game.effects.sizeTime=.01;game.step(PHYSICS_STEP,control);expect(game.paddle.width).toBe(136);expect(game.effects.size).toBe(null);
 });
 it('keeps an enlarged paddle within both sides of the field',()=>{
  const {game}=fixture();game.collectPower('wide',input(0,400));expect(game.paddle.x).toBe(102);
  game.syncPaddle(input(960,400));expect(game.paddle.x).toBe(858);
 });
 it('combines and refreshes independent timed effects',()=>{
  const {game,control}=fixture();
  for(const type of ['slow','fireball','barrier'] as const){game.collectPower(type,control);game.effects[type]=1;game.collectPower(type,control);}
  expect([game.effects.slow,game.effects.fireball,game.effects.barrier]).toEqual([8,8,12]);
  game.step(PHYSICS_STEP,control);
  expect(game.effects.slow).toBeCloseTo(8-PHYSICS_STEP);expect(game.effects.barrier).toBeCloseTo(12-PHYSICS_STEP);
 });
 it('expires slow, fireball and barrier',()=>{
  const {game,control}=fixture();game.effects.slow=game.effects.fireball=game.effects.barrier=.01;
  game.step(PHYSICS_STEP,control);expect([game.effects.slow,game.effects.fireball,game.effects.barrier]).toEqual([0,0,0]);
 });
 it('slows all ball movement without slowing paddle movement or lengthening real bonus duration',()=>{
  const {game,control}=fixture();game.ball={x:200,y:300,vx:120,vy:-240,radius:8};game.collectPower('slow',control);
  game.step(PHYSICS_STEP,input(500,420));
  expect(game.ball.x).toBeCloseTo(200+120*.65*PHYSICS_STEP);expect(game.ball.y).toBeCloseTo(300-240*.65*PHYSICS_STEP);
  expect(game.paddle.x).toBe(500);expect(game.effects.slow).toBeCloseTo(8-PHYSICS_STEP);
 });
 it('grants a life up to five then points, and points in challenge mode',()=>{
  const {game,control}=fixture();game.collectPower('life',control);expect(game.lives).toBe(4);
  game.collectPower('life',control);game.collectPower('life',control);expect(game.lives).toBe(5);expect(game.score).toBe(500);
  const challenge=fixture('challenge');challenge.game.collectPower('life',challenge.control);
  expect(challenge.game.score).toBe(500);expect(challenge.game.lives).toBe(3);
 });
 it('caps multiball at three and gives new balls finite non-horizontal velocities',()=>{
  const {game,control}=fixture();game.collectPower('multiball',control);game.collectPower('multiball',control);
  expect(game.balls).toHaveLength(3);
  for(const b of game.balls){expect(Math.hypot(b.vx,b.vy)).toBeCloseTo(game.speed);expect(Math.abs(b.vy)).toBeGreaterThanOrEqual(game.speed*.35-.0001);}
  expect(new Set(game.balls.map(b=>b.vx)).size).toBe(3);
 });
 it('lets fireball destroy several tough bricks without reflecting from them',()=>{
  const {game,control}=fixture();game.speed=6000;game.ball={x:440,y:300,vx:0,vy:-6000,radius:8};
  game.bricks.push(brick(1,400,260,3),brick(2,400,220,2));
  game.collectPower('fireball',control);game.step(PHYSICS_STEP,control);
  expect(game.bricks.filter(b=>b.alive)).toHaveLength(1);expect(game.ball.vy).toBeLessThan(0);expect(game.score).toBe(700);
 });
 it('bounces all balls from the barrier without consuming a life',()=>{
  const {game,control}=fixture();game.collectPower('barrier',control);
  game.balls=[100,800].map(x=>({x,y:510,vx:0,vy:600,radius:8}));game.speed=600;
  game.step(PHYSICS_STEP,control);
  expect(game.balls.every(b=>b.vy<0)).toBe(true);expect(game.lives).toBe(3);expect(game.balls).toHaveLength(2);
 });
});
describe('M4 challenge and pauses',()=>{
 it('counts only moving-ball play, not launch or level transitions',()=>{
  const control=input(),game=new BreakerGame({width:960,height:540},control,'challenge');
  steps(game,control,180);expect(game.timeLeft).toBe(60);game.step(PHYSICS_STEP,control);expect(game.timeLeft).toBeCloseTo(60-PHYSICS_STEP);
  game.state='won';game.countdown=3;steps(game,control,60);expect(game.timeLeft).toBeCloseTo(60-PHYSICS_STEP);
 });
 it('uses unlimited attempts in challenge while retaining score and remaining time',()=>{
  const {game,control}=fixture('challenge');game.score=800;game.timeLeft=22;game.ball.y=550;game.ball.vy=300;
  game.step(PHYSICS_STEP,control);expect(game.lives).toBe(3);expect(game.state).toBe('serve');expect(game.score).toBe(800);
  expect(game.timeLeft).toBeCloseTo(22-PHYSICS_STEP);
 });
 it('finishes at exactly sixty active seconds, preserves result, then resets',()=>{
  const {game,control}=fixture('challenge');game.timeLeft=.01;game.score=900;game.collectPower('slow',control);
  game.step(PHYSICS_STEP,control);expect(game.state).toBe('finished');expect(game.timeLeft).toBe(0);expect(game.score).toBe(900);
  expect(game.effects).toEqual(freshEffects());steps(game,control,481);expect(game.state).toBe('serve');expect(game.timeLeft).toBe(60);expect(game.score).toBe(0);
 });
 it('freezes ball positions, drops, effects, combo and challenge time when control is inactive',()=>{
  const {game,control}=fixture('challenge');game.collectPower('slow',control);game.combo=3;game.comboTime=2;
  game.drops=[{id:1,type:'wide',x:200,y:300}];const snapshot=JSON.stringify(game);control.active=false;
  steps(game,control,600);expect(JSON.stringify(game)).toBe(snapshot);
 });
 it('does not advance M4 timers when the application clock is paused',()=>{
  const {game,control}=fixture('challenge');game.collectPower('fireball',control);const clock=new SimulationClock();
  clock.advance(0,true,dt=>game.step(dt,control));
  clock.advance(10000,false,dt=>game.step(dt,control));clock.advance(10016,true,dt=>game.step(dt,control));
  expect(game.timeLeft).toBe(60);expect(game.effects.fireball).toBe(8);
 });
});

describe('M4 duration boundaries',()=>{
 it('uses the current paddle width for capsule contact when Wide expires',()=>{
  const {game,control}=fixture();game.collectPower('wide',control);game.effects.sizeTime=.01;
  game.drops=[{id:1,type:'life',x:575,y:401}];
  game.step(PHYSICS_STEP,control);expect(game.lives).toBe(3);expect(game.drops).toHaveLength(1);
 });
 it('completes sixty active seconds at the fixed timestep without a negative clock',()=>{
  const {game,control}=fixture('challenge');
  for(let i=0;i<3599;i++){
   game.ball={x:480,y:300,vx:0,vy:-300,radius:8};game.step(PHYSICS_STEP,control);
  }
  expect(game.state).toBe('playing');expect(game.timeLeft).toBeCloseTo(PHYSICS_STEP);
  game.step(PHYSICS_STEP,control);expect(game.state).toBe('finished');expect(game.timeLeft).toBe(0);
 });
});
