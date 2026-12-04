import type {GameEvent} from '../game/events';
import type {Ball,BreakerGame} from '../game/breaker';
import {POWER_INFO} from '../game/powerups';
import {arcade} from './palette';

export const FX_LIMITS={particles:120,shards:24,popups:16,rings:24,trail:8} as const;
interface Particle {x:number;y:number;vx:number;vy:number;life:number;max:number;color:string;size:number}
interface Shard extends Particle {width:number;height:number;angle:number;spin:number}
interface Popup {x:number;y:number;life:number;max:number;text:string;color:string}
interface Ring {x:number;y:number;life:number;max:number;color:string}
interface TrailPoint {x:number;y:number}
export class Presentation {
  particles:Particle[]=[];
  shards:Shard[]=[];
  popups:Popup[]=[];
  rings:Ring[]=[];
  trails=new Map<Ball,TrailPoint[]>();
  time=0;
  reduced=false;
  shake=0;
  private trailTime=0;
  private seed=918273;

  setReduced(reduced:boolean):void {
    this.reduced=reduced;
    if(reduced){this.particles=[];this.shards=[];this.rings=[];this.trails.clear();this.shake=0;}
  }
  reset():void {
    this.particles=[];this.shards=[];this.popups=[];this.rings=[];this.trails.clear();
    this.time=0;this.shake=0;this.trailTime=0;
  }
  private random():number {this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;return this.seed/4294967296;}
  private popup(event:GameEvent,text:string,color:string):void {
    if(this.popups.length>=FX_LIMITS.popups)this.popups.shift();
    this.popups.push({x:event.x,y:event.y,life:1,max:1,text,color});
  }
  accept(events:readonly GameEvent[]):void {
    for(const event of events){
      const color=event.kind==='collect'&&event.power?POWER_INFO[event.power].color:
        arcade.bricks[(event.color??0)%arcade.bricks.length]!;
      if(event.kind==='brick')this.popup(event,'+'+(event.value??100)+((event.combo??0)>1?'  ×'+event.combo:''),'#fff0d4');
      if(event.kind==='damage')this.popup(event,'+25','#ffe4ae');
      if(event.kind==='collect'&&event.power)this.popup(event,POWER_INFO[event.power].label,color);
      if(event.kind==='clear')this.popup(event,'LEVEL CLEAR  +'+(event.value??0),'#ffe1a0');
      if(event.kind==='miss')this.popup(event,'Another try','#ffc49c');
      if(this.reduced)continue;
      if(['brick','damage','paddle','barrier','collect','launch','clear'].includes(event.kind)){
        if(this.rings.length>=FX_LIMITS.rings)this.rings.shift();
        this.rings.push({x:event.x,y:event.y,life:.32,max:.32,color});
      }
      const count=event.kind==='brick'?8:event.kind==='collect'?16:event.kind==='clear'?28:event.kind==='paddle'?4:0;
      for(let i=0;i<count&&this.particles.length<FX_LIMITS.particles;i++){
        const angle=this.random()*Math.PI*2,speed=40+this.random()*95,life=.35+this.random()*.35;
        this.particles.push({x:event.x,y:event.y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed-35,
          life,max:life,color,size:2+this.random()*3});
      }
      if(event.kind==='brick'){
        const width=event.width??80,height=event.height??24;
        for(let i=0;i<4&&this.shards.length<FX_LIMITS.shards;i++){
          const life=.35+this.random()*.16;
          this.shards.push({x:event.x+(i%2-.5)*width/2,y:event.y+(Math.floor(i/2)-.5)*height/2,
            vx:(i%2-.5)*100,vy:-30-this.random()*50,life,max:life,color,size:0,width:width/2-2,height:height/2-2,
            angle:0,spin:(this.random()-.5)*6});
        }
      }
      if(event.kind==='barrier'||event.kind==='clear'||(event.kind==='brick'&&(event.combo??0)>=4))this.shake=.16;
    }
  }
  step(dt:number,game:BreakerGame|null):void {
    this.time+=dt;this.shake=Math.max(0,this.shake-dt);
    this.popups=this.popups.filter(p=>{p.life-=dt;if(!this.reduced)p.y-=24*dt;return p.life>0;});
    if(this.reduced)return;
    for(const list of [this.particles,this.shards]){
      for(const p of list){p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=150*dt;}
    }
    this.particles=this.particles.filter(p=>p.life>0);
    this.shards=this.shards.filter(p=>{p.angle+=p.spin*dt;return p.life>0;});
    this.rings=this.rings.filter(p=>{p.life-=dt;return p.life>0;});
    if(!game||game.state!=='playing'){this.trails.clear();return;}
    const live=new Set(game.balls);
    for(const ball of this.trails.keys())if(!live.has(ball))this.trails.delete(ball);
    this.trailTime+=dt;
    if(this.trailTime>=1/30-1e-8){
      this.trailTime=0;
      for(const ball of game.balls){
        const points=this.trails.get(ball)??[];
        points.push({x:ball.x,y:ball.y});if(points.length>FX_LIMITS.trail)points.shift();
        this.trails.set(ball,points);
      }
    }
  }
  drawTrails(ctx:CanvasRenderingContext2D,fire:boolean):void {
    if(this.reduced)return;
    ctx.save();ctx.fillStyle=fire?'#ff9a32':'#ffe4ae';
    for(const points of this.trails.values())for(let i=0;i<points.length;i++){
      ctx.globalAlpha=(i+1)/points.length*.16;ctx.beginPath();
      ctx.arc(points[i]!.x,points[i]!.y,2+(i+1)/points.length*4,0,Math.PI*2);ctx.fill();
    }
    ctx.restore();
  }
  draw(ctx:CanvasRenderingContext2D,width:number,height:number):void {
    ctx.save();
    for(const shard of this.shards){
      ctx.save();ctx.globalAlpha=Math.max(0,shard.life/shard.max)*.85;
      ctx.translate(shard.x,shard.y);ctx.rotate(shard.angle);ctx.fillStyle=shard.color;
      ctx.fillRect(-shard.width/2,-shard.height/2,shard.width,shard.height);ctx.restore();
    }
    for(const p of this.particles){
      ctx.globalAlpha=Math.max(0,p.life/p.max)*.8;ctx.fillStyle=p.color;ctx.fillRect(p.x-p.size/2,p.y-p.size/2,p.size,p.size);
    }
    ctx.lineWidth=2;
    for(const ring of this.rings){
      ctx.globalAlpha=ring.life/ring.max*.55;ctx.strokeStyle=ring.color;ctx.beginPath();
      ctx.arc(ring.x,ring.y,10+(1-ring.life/ring.max)*26,0,Math.PI*2);ctx.stroke();
    }
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 17px "Segoe UI",sans-serif';
    for(const popup of this.popups){
      ctx.globalAlpha=Math.min(1,popup.life*4);
      const measured=ctx.measureText(popup.text).width,padding=10,half=measured/2+padding;
      const x=Math.max(half+4,Math.min(width-half-4,popup.x)),y=Math.max(82,Math.min(height-26,popup.y));
      ctx.fillStyle='#241205ed';ctx.beginPath();ctx.roundRect(x-half,y-14,half*2,28,6);ctx.fill();
      ctx.fillStyle=popup.color;ctx.fillText(popup.text,x,y);
    }
    ctx.restore();
  }
}
