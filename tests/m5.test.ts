import {describe,expect,it} from 'vitest';
import {Presentation,FX_LIMITS} from '../src/render/presentation';
import {BreakerGame} from '../src/game/breaker';
import {GameAudio,MAX_VOICES} from '../src/audio/game-audio';
import {MusicClock,MUSIC_STEP,melody,midi} from '../src/audio/music';
import type {GameEvent} from '../src/game/events';
import type {PaddleInput} from '../src/input/control';
const control:PaddleInput={source:'mouse',active:true,position:{x:480,y:420},width:136};
const brick:GameEvent={kind:'brick',x:200,y:150,width:94,height:24,value:300,combo:3,color:1};
describe('M5 event delivery',()=>{
 it('emits a countdown once, drains it, and clears old events at restart',()=>{
  const game=new BreakerGame({width:960,height:540},control);
  expect(game.drainEvents().map(e=>[e.kind,e.value])).toEqual([['countdown',3]]);
  expect(game.drainEvents()).toEqual([]);
  for(let i=0;i<180;i++)game.step(1/60,control);
  expect(game.drainEvents().map(e=>[e.kind,e.value])).toEqual([['countdown',2],['countdown',1],['launch',undefined]]);
  game.collectPower('life',control);game.restart(control);
  expect(game.drainEvents().map(e=>e.kind)).toEqual(['countdown']);
 });
 it('emits the scored brick event and caps an undrained queue',()=>{
  const game=new BreakerGame({width:960,height:540},control);game.drainEvents();game.state='playing';
  game.bricks=[{id:1,row:0,x:400,y:200,width:80,height:20,alive:true},{id:2,row:0,x:900,y:20,width:30,height:20,alive:true}];
  game.ball={x:440,y:230,vx:0,vy:-600,radius:8};game.speed=600;game.step(1/60,control);
  const event=game.drainEvents().find(e=>e.kind==='brick');
  expect(event?.value).toBe(100);expect(event?.width).toBe(80);expect(event?.x).toBe(440);
  for(let i=0;i<200;i++)game.collectPower('life',control);
  expect(game.drainEvents()).toHaveLength(96);
 });
});
describe('M5 bounded presentation',()=>{
 it('bounds every effect list during a large burst',()=>{
  const fx=new Presentation();fx.accept(Array.from({length:400},()=>brick));
  expect(fx.particles.length).toBeLessThanOrEqual(FX_LIMITS.particles);
  expect(fx.shards.length).toBeLessThanOrEqual(FX_LIMITS.shards);
  expect(fx.rings.length).toBeLessThanOrEqual(FX_LIMITS.rings);
  expect(fx.popups).toHaveLength(FX_LIMITS.popups);
  fx.step(2,null);expect(fx.particles).toHaveLength(0);expect(fx.shards).toHaveLength(0);expect(fx.popups).toHaveLength(0);expect(fx.rings).toHaveLength(0);
 });
 it('keeps readable static feedback with reduced motion and clears movement immediately',()=>{
  const fx=new Presentation();fx.accept([brick,{...brick,kind:'clear'}]);fx.setReduced(true);fx.accept([brick]);
  expect(fx.particles).toHaveLength(0);expect(fx.shards).toHaveLength(0);expect(fx.rings).toHaveLength(0);expect(fx.shake).toBe(0);
  const y=fx.popups[0]!.y;fx.step(.2,null);expect(fx.popups[0]!.y).toBe(y);
  expect(fx.popups[0]!.text).toContain('+300');
 });
 it('bounds trails for three live balls and removes lost-ball references',()=>{
  const fx=new Presentation(),game=new BreakerGame({width:960,height:540},control);game.state='playing';game.collectPower('multiball',control);
  for(let i=0;i<100;i++)fx.step(1/60,game);
  expect(fx.trails.size).toBe(3);for(const trail of fx.trails.values())expect(trail.length).toBe(FX_LIMITS.trail);
  game.balls.splice(1);fx.step(1/60,game);expect(fx.trails.size).toBe(1);
  game.state='serve';fx.step(1/60,game);expect(fx.trails.size).toBe(0);
 });
 it('resets presentation without changing game state or the motion preference',()=>{
  const fx=new Presentation();fx.setReduced(true);fx.accept([brick]);fx.step(.1,null);fx.reset();
  expect(fx.reduced).toBe(true);expect(fx.popups).toHaveLength(0);expect(fx.time).toBe(0);
 });
});
describe('original music scheduling',()=>{
 it('uses a repeatable motif and correct reference tuning',()=>{
  expect(melody).toHaveLength(32);expect(midi(69)).toBe(440);expect(midi(81)).toBe(880);
 });
 it('schedules ahead with a bounded catch-up window and resets after a pause',()=>{
  const clock=new MusicClock();expect(clock.advance(0)).toEqual([{time:.025,index:0}]);
  expect(clock.advance(.001)).toEqual([]);
  const next=clock.advance(MUSIC_STEP);expect(next[0]?.index).toBe(1);
  const afterGap=clock.advance(10000);expect(afterGap.length).toBeLessThanOrEqual(4);expect(afterGap.every(b=>b.time>=10000)).toBe(true);
  clock.reset();expect(clock.advance(20000)[0]?.index).toBe(0);
 });
});

class Param {
 value=0;
 setValueAtTime(value:number):void{this.value=value;}
 exponentialRampToValueAtTime(value:number):void{this.value=value;}
 setTargetAtTime(value:number):void{this.value=value;}
 linearRampToValueAtTime(value:number):void{this.value=value;}
 cancelScheduledValues():void{}
}
class Node {
 gain=new Param();frequency=new Param();threshold=new Param();knee=new Param();ratio=new Param();attack=new Param();release=new Param();
 type='sine';buffer:unknown=null;onended:(()=>void)|null=null;
 started=0;stopped=0;disconnected=0;
 connect():void{}disconnect():void{this.disconnected++;}
 start():void{this.started++;}stop():void{this.stopped++;}
}
class Context {
 state='suspended';currentTime=0;sampleRate=48000;destination=new Node();nodes:Node[]=[];resumeCount=0;closeCount=0;
 createGain():Node {const node=new Node();this.nodes.push(node);return node;}
 createDynamicsCompressor():Node{return this.createGain();}
 createOscillator():Node{return this.createGain();}
 createBufferSource():Node{return this.createGain();}
 createBuffer(_channels:number,length:number):{getChannelData:()=>Float32Array}{return {getChannelData:()=>new Float32Array(length)};}
 async resume():Promise<void>{this.resumeCount++;this.state='running';}
 async close():Promise<void>{this.closeCount++;this.state='closed';}
}
describe('M5 audio lifecycle',()=>{
 it('is lazy, starts only on unlock and releases every voice and context on stop',async()=>{
  const ctx=new Context();let creates=0;const audio=new GameAudio(()=>{creates++;return ctx as unknown as AudioContext;});
  audio.setActive(true);audio.consume([brick]);audio.tick();expect(creates).toBe(0);
  await audio.unlock();audio.consume([brick]);expect(creates).toBe(1);expect(audio.voiceCount).toBe(1);
  audio.stop();expect(audio.voiceCount).toBe(0);expect(ctx.closeCount).toBe(1);expect(audio.state).toBe('not started');
 });
 it('enforces a shared voice limit for effects and music, and drains on pause',async()=>{
  const ctx=new Context(),audio=new GameAudio(()=>ctx as unknown as AudioContext);await audio.unlock();audio.setActive(true);audio.setMusicPlaying(true);
  for(let i=0;i<100;i++){ctx.currentTime+=.08;audio.consume([{kind:'collect',x:0,y:0,power:'wide'}]);audio.tick();}
  expect(audio.voiceCount).toBeLessThanOrEqual(MAX_VOICES);expect(audio.voiceCount).toBe(MAX_VOICES);
  audio.setActive(false);expect(audio.voiceCount).toBe(0);
  audio.consume([brick]);audio.tick();expect(audio.voiceCount).toBe(0);
  const buses=ctx.nodes.slice(0,2);expect(buses.every(bus=>bus.gain.value===0)).toBe(true);
 });
 it('mutes all audio immediately and clamps the independent volume values',async()=>{
  const ctx=new Context(),audio=new GameAudio(()=>ctx as unknown as AudioContext);await audio.unlock();audio.setActive(true);
  audio.consume([brick]);audio.setEnabled(false);expect(audio.voiceCount).toBe(0);
  audio.consume([brick]);expect(audio.voiceCount).toBe(0);
  audio.setVolumes(2,-1);expect([audio.effectsVolume,audio.musicVolume]).toEqual([1,0]);
  audio.setVolumes(Number.NaN,.3);expect([audio.effectsVolume,audio.musicVolume]).toEqual([0,.3]);
 });
 it('clears only music voices when its slider is zero, keeping independent effects',async()=>{
  const ctx=new Context(),audio=new GameAudio(()=>ctx as unknown as AudioContext);await audio.unlock();audio.setActive(true);audio.setMusicPlaying(true);
  audio.tick();audio.consume([brick]);expect(audio.voiceCount).toBeGreaterThan(1);
  audio.setVolumes(.5,0);expect(audio.voiceCount).toBe(1);
  audio.setVolumes(0,.5);expect(audio.voiceCount).toBe(0);
 });
 it('rate limits repeated same-frame contacts instead of making a wall of sound',async()=>{
  const ctx=new Context(),audio=new GameAudio(()=>ctx as unknown as AudioContext);await audio.unlock();audio.setActive(true);
  audio.consume(Array.from({length:80},()=>brick));expect(audio.voiceCount).toBe(1);
  ctx.currentTime=.1;audio.consume([brick]);expect(audio.voiceCount).toBe(2);
 });
 it('continues safely when Web Audio is unavailable or resume is rejected',async()=>{
  const missing=new GameAudio(()=>{throw Error('Unavailable');});await missing.unlock();expect(missing.problem).toContain('silently');
  const ctx=new Context();ctx.resume=async()=>{throw Error('blocked');};
  const blocked=new GameAudio(()=>ctx as unknown as AudioContext);await blocked.unlock();blocked.setActive(true);blocked.consume([brick]);blocked.tick();
  expect(blocked.voiceCount).toBe(0);expect(blocked.problem).toContain('silently');
 });
 it('does not construct a context while globally muted',async()=>{
  let creates=0;const audio=new GameAudio(()=>{creates++;throw Error('unexpected');});audio.setEnabled(false);await audio.unlock();expect(creates).toBe(0);
 });
});
