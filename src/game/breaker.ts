import type {BoardSize} from '../render/viewport';
import type {PaddleInput} from '../input/control';
import {sweepCircle} from './collision';
import type {Hit,Vector} from './collision';
import type {GameEvent} from './events';
import {createLevel} from './level';
import type {Brick} from './level';
import {freshEffects,POWER_INFO,POWER_TYPES} from './powerups';
import type {PowerDrop,PowerType} from './powerups';

export interface Ball extends Vector {vx:number;vy:number;radius:number}
export interface Paddle extends Vector {width:number}
type Contact=Hit & {kind:'wall'|'brick'|'paddle'|'barrier';brick?:Brick};
export type GameMode='classic'|'challenge';
export type RoundState='serve'|'playing'|'won'|'gameover'|'finished';
const NUDGE=.001,TIME_EPS=1e-7,PADDLE_HALF_HEIGHT=6,DROP_SPEED=150;

export class BreakerGame {
  readonly board:BoardSize;
  readonly mode:GameMode;
  bricks:Brick[];
  balls:Ball[]=[];
  paddle:Paddle;
  state:RoundState='serve';
  countdown=3;
  returns=0;
  misses=0;
  speed=300;
  score=0;
  lives=3;
  level=1;
  combo=0;
  comboTime=0;
  timeLeft=60;
  drops:PowerDrop[]=[];
  effects=freshEffects();
  notice='';
  noticeTime=0;
  private events:GameEvent[]=[];
  drainEvents():GameEvent[] {const events=this.events;this.events=[];return events;}
  private emit(event:GameEvent):void {if(this.events.length<96)this.events.push(event);}
  private destroyed=0;
  private dropSerial=0;
  private serveDirection=1;
  private parkedBall:Ball={x:480,y:350,vx:0,vy:0,radius:8};

  constructor(board:BoardSize,input:PaddleInput,mode:GameMode='classic'){
    this.board={...board};this.mode=mode;this.bricks=createLevel(board.width);
    this.paddle={...input.position,width:input.width};this.resetServe(input);
  }
  // The primary ball is also exposed for diagnostics and single-ball fixtures.
  get ball():Ball {return this.balls[0]??this.parkedBall;}
  set ball(value:Ball) {this.balls=[value];}
  get remaining():number {return this.bricks.reduce((n,brick)=>n+Number(brick.alive),0);}
  get baseSpeed():number {return Math.min(420,300+(this.level-1)*18);}
  get maxSpeed():number {return Math.min(560,440+(this.level-1)*18);}
  effectiveWidth(base:number):number {
    return Math.max(48,Math.min(this.board.width,base*(this.effects.size==='wide'?1.5:this.effects.size==='narrow'?.7:1)));
  }
  syncPaddle(input:PaddleInput):void {
    const width=this.effectiveWidth(input.width),half=width/2;
    this.paddle={x:Math.max(half,Math.min(this.board.width-half,input.position.x)),
      y:Math.max(PADDLE_HALF_HEIGHT,Math.min(this.board.height-PADDLE_HALF_HEIGHT,input.position.y)),width};
    if(this.state==='serve')this.attachBall();
  }
  restart(input:PaddleInput):void {
    this.events=[];
    this.level=1;this.bricks=createLevel(this.board.width);this.score=0;this.lives=3;
    this.returns=0;this.misses=0;this.timeLeft=60;this.destroyed=0;this.dropSerial=0;
    this.serveDirection=1;this.resetServe(input);
  }
  private clearEffects():void {
    this.effects=freshEffects();this.drops=[];this.combo=0;this.comboTime=0;this.notice='';this.noticeTime=0;
  }
  private resetServe(input:PaddleInput):void {
    this.clearEffects();this.state='serve';this.countdown=3;this.speed=this.baseSpeed;
    this.balls=[{x:480,y:350,vx:0,vy:0,radius:8}];this.syncPaddle(input);
    this.emit({kind:'countdown',x:this.paddle.x,y:this.paddle.y,value:3});
  }
  private attachBall():void {
    const ball=this.ball;
    ball.x=this.paddle.x;
    // Keep a serve clear of every level, including when a player is high in the frame.
    ball.y=Math.min(this.board.height-ball.radius-1,Math.max(246,this.paddle.y-PADDLE_HALF_HEIGHT-ball.radius-2));
    ball.vx=0;ball.vy=0;
  }
  step(dt:number,input:PaddleInput):void {
    if(!input.active||dt<=0)return;
    const previous={...this.paddle};this.syncPaddle(input);
    if(this.state==='gameover'||this.state==='finished'){
      this.countdown-=dt;if(this.countdown<=0)this.restart(input);return;
    }
    if(this.state==='won'){
      this.countdown-=dt;
      if(this.countdown<=0){this.level++;this.bricks=createLevel(this.board.width,this.level);this.resetServe(input);}
      return;
    }
    if(this.state==='serve'){
      const previousCount=Math.ceil(this.countdown);
      this.countdown=Math.max(0,this.countdown-dt);
      if(Math.ceil(this.countdown)<previousCount&&this.countdown>1e-8)this.emit({kind:'countdown',x:this.paddle.x,y:this.paddle.y,value:Math.ceil(this.countdown)});
      if(this.countdown<=1e-8){
        this.state='playing';this.ball.vx=this.serveDirection*this.speed*.36;
        this.ball.vy=-Math.sqrt(this.speed*this.speed-this.ball.vx*this.ball.vx);
        this.emit({kind:'launch',x:this.ball.x,y:this.ball.y});
      }
      return;
    }
    if(this.mode==='challenge'){
      const active=Math.min(dt,this.timeLeft);
      this.timeLeft=Math.max(0,this.timeLeft-dt);
      // A partial final tick must not allow play beyond the sixty-second limit.
      if(active>TIME_EPS)this.play(active,previous,input);
      if(this.timeLeft<=1e-8){this.timeLeft=0;this.state='finished';this.countdown=8;this.clearEffects();this.emit({kind:'finish',x:this.board.width/2,y:this.board.height/2});}
    }else this.play(dt,previous,input);
  }
  private play(dt:number,previous:Paddle,input:PaddleInput):void {
    this.tickEffects(dt);this.syncPaddle(input);
    const survivors:Ball[]=[];
    for(const ball of this.balls){
      if(this.move(ball,dt,previous))survivors.push(ball);
      if(this.remaining===0)break;
    }
    this.balls=survivors;
    if(this.remaining===0){
      this.score+=500*this.level;this.state='won';this.countdown=3;this.clearEffects();
      this.emit({kind:'clear',x:this.board.width/2,y:this.board.height/2-75,value:500*this.level});return;
    }
    if(!this.balls.length){
      this.misses++;this.serveDirection*=-1;
      this.emit({kind:'miss',x:this.paddle.x,y:this.paddle.y-30});
      if(this.mode==='classic')this.lives--;
      if(this.lives<=0){this.state='gameover';this.countdown=8;this.clearEffects();this.emit({kind:'over',x:this.board.width/2,y:this.board.height/2});}
      else this.resetServe(input);
      return;
    }
    this.moveDrops(dt,previous,input);
  }
  private tickEffects(dt:number):void {
    const effects=this.effects;
    effects.sizeTime=Math.max(0,effects.sizeTime-dt);if(effects.sizeTime<=1e-8)effects.size=null;
    effects.slow=Math.max(0,effects.slow-dt);
    effects.fireball=Math.max(0,effects.fireball-dt);
    effects.barrier=Math.max(0,effects.barrier-dt);
    this.comboTime=Math.max(0,this.comboTime-dt);if(this.comboTime<=1e-8)this.combo=0;
    this.noticeTime=Math.max(0,this.noticeTime-dt);if(!this.noticeTime)this.notice='';
  }
  collectPower(type:PowerType,input:PaddleInput):void {
    this.notice=POWER_INFO[type].label;this.noticeTime=3;
    this.emit({kind:'collect',x:this.paddle.x,y:this.paddle.y-32,power:type});
    switch(type){
      case 'wide':case 'narrow':this.effects.size=type;this.effects.sizeTime=12;this.syncPaddle(input);break;
      case 'slow':this.effects.slow=8;break;
      case 'fireball':this.effects.fireball=8;break;
      case 'barrier':this.effects.barrier=12;break;
      case 'life':
        if(this.mode==='challenge'||this.lives>=5){this.score+=500;this.notice='Extra life → +500 points';}
        else this.lives++;
        break;
      case 'multiball':{
        const source=this.balls[0];if(!source||this.state!=='playing')break;
        for(const angle of [-Math.PI/7,Math.PI/7]){
          if(this.balls.length>=3)break;
          const ball={...source,vx:source.vx*Math.cos(angle)-source.vy*Math.sin(angle),
            vy:source.vx*Math.sin(angle)+source.vy*Math.cos(angle)};
          this.constrainVelocity(ball);this.balls.push(ball);
        }
        break;
      }
    }
  }
  private moveDrops(dt:number,previous:Paddle,input:PaddleInput):void {
    const velocity={x:(this.paddle.x-previous.x)/dt,y:(this.paddle.y-previous.y)/dt};
    const collected:PowerType[]=[];
    this.drops=this.drops.filter(drop=>{
      const hit=sweepCircle(drop,{x:-velocity.x,y:DROP_SPEED-velocity.y},14,
        {x:previous.x-this.paddle.width/2,y:previous.y-6,width:this.paddle.width,height:12},dt);
      drop.y+=DROP_SPEED*dt;
      if(hit){collected.push(drop.type);return false;}
      return drop.y-14<=this.board.height;
    });
    for(const type of collected)this.collectPower(type,input);
  }
  private damageBrick(brick:Brick,fire:boolean):void {
    const hp=brick.hp??1;
    brick.hp=fire?0:hp-1;
    if(brick.hp>0){this.score+=25;this.emit({kind:'damage',x:brick.x+brick.width/2,y:brick.y+brick.height/2,value:25,color:brick.row});return;}
    brick.alive=false;this.combo=Math.min(5,this.combo+1);this.comboTime=4;
    const points=100*(brick.maxHp??1)*this.combo;this.score+=points;this.destroyed++;
    this.emit({kind:'brick',x:brick.x+brick.width/2,y:brick.y+brick.height/2,width:brick.width,height:brick.height,value:points,combo:this.combo,color:(brick.row+Math.floor((brick.id%8)/2))%4});
    // A repeatable seven-item rotation guarantees that each bonus can be encountered.
    if(this.destroyed%3===2){
      const type=POWER_TYPES[this.dropSerial%POWER_TYPES.length]!;
      this.drops.push({id:this.dropSerial++,type,x:brick.x+brick.width/2,y:brick.y+brick.height/2});
    }
  }
  private constrainVelocity(ball:Ball):void {
    const direction=ball.vy>0?1:-1,length=Math.hypot(ball.vx,ball.vy)||1;
    ball.vx=ball.vx/length*this.speed;ball.vy=ball.vy/length*this.speed;
    if(Math.abs(ball.vy)<this.speed*.35){
      ball.vy=direction*this.speed*.35;
      ball.vx=(ball.vx<0?-1:1)*Math.sqrt(this.speed*this.speed-ball.vy*ball.vy);
    }
  }
  private move(ball:Ball,dt:number,previous:Paddle):boolean {
    const factor=this.effects.slow>0?.65:1;
    const paddleVelocity={x:(this.paddle.x-previous.x)/dt,y:(this.paddle.y-previous.y)/dt};
    let remaining=dt,elapsed=0,paddleHit=false;
    for(let iteration=0;iteration<12&&remaining>TIME_EPS;iteration++){
      const velocity={x:ball.vx*factor,y:ball.vy*factor};
      let earliest=remaining+1;let contacts:Contact[]=[];
      const offer=(hit:Contact):void=>{
        if(hit.time < -TIME_EPS || hit.time>remaining+TIME_EPS)return;
        if(hit.time<earliest-TIME_EPS){earliest=Math.max(0,hit.time);contacts=[hit];}
        else if(Math.abs(hit.time-earliest)<=TIME_EPS)contacts.push(hit);
      };
      if(velocity.x<0)offer({kind:'wall',time:(ball.radius-ball.x)/velocity.x,nx:1,ny:0,depth:0});
      if(velocity.x>0)offer({kind:'wall',time:(this.board.width-ball.radius-ball.x)/velocity.x,nx:-1,ny:0,depth:0});
      if(velocity.y<0)offer({kind:'wall',time:(ball.radius-ball.y)/velocity.y,nx:0,ny:1,depth:0});
      if(this.effects.barrier>0&&velocity.y>0){
        const line=this.board.height-18-ball.radius;
        offer({kind:'barrier',time:Math.max(0,(line-ball.y)/velocity.y),nx:0,ny:-1,depth:0});
      }
      for(const brick of this.bricks)if(brick.alive){
        const hit=sweepCircle(ball,velocity,ball.radius,brick,remaining);
        if(hit)offer({...hit,kind:'brick',brick});
      }
      const paddleNow={x:previous.x+paddleVelocity.x*elapsed,y:previous.y+paddleVelocity.y*elapsed,width:this.paddle.width};
      const relative={x:velocity.x-paddleVelocity.x,y:velocity.y-paddleVelocity.y};
      if(!paddleHit && relative.y>0 && ball.y<=paddleNow.y){
        const hit=sweepCircle(ball,relative,ball.radius,
          {x:paddleNow.x-paddleNow.width/2,y:paddleNow.y-PADDLE_HALF_HEIGHT,width:paddleNow.width,height:PADDLE_HALF_HEIGHT*2},remaining);
        if(hit&&hit.ny<-.01)offer({...hit,kind:'paddle'});
      }
      if(!contacts.length){ball.x+=velocity.x*remaining;ball.y+=velocity.y*remaining;remaining=0;break;}
      ball.x+=velocity.x*earliest;ball.y+=velocity.y*earliest;elapsed+=earliest;remaining-=earliest;
      const hitPaddle=contacts.find(contact=>contact.kind==='paddle');
      const fire=this.effects.fireball>0;
      for(const contact of contacts)if(contact.brick)this.damageBrick(contact.brick,fire);
      if(hitPaddle){
        paddleHit=true;this.returns++;
        this.emit({kind:'paddle',x:ball.x,y:ball.y});this.combo=0;this.comboTime=0;
        this.speed=Math.min(this.maxSpeed,this.speed+6);
        const center=previous.x+paddleVelocity.x*elapsed;
        const impact=Math.max(-1,Math.min(1,(ball.x-center)/(this.paddle.width/2)));
        const angle=impact*(65*Math.PI/180);
        ball.vx=this.speed*Math.sin(angle);ball.vy=-this.speed*Math.cos(angle);
        const top=previous.y+paddleVelocity.y*elapsed-PADDLE_HALF_HEIGHT;
        ball.y=top-ball.radius-NUDGE;
        if(ball.y<ball.radius){ball.y=top+PADDLE_HALF_HEIGHT*2+ball.radius+NUDGE;ball.vy=Math.abs(ball.vy);}
      }else{
        for(const contact of contacts){
          if(contact.kind==='wall'||contact.kind==='barrier')this.emit({kind:contact.kind,x:ball.x,y:ball.y});
          if(contact.kind==='brick'&&fire)continue;
          const dot=ball.vx*contact.nx+ball.vy*contact.ny;
          if(dot<0){ball.vx-=2*dot*contact.nx;ball.vy-=2*dot*contact.ny;}
          if(contact.kind==='barrier')ball.y=this.board.height-18-ball.radius-NUDGE;
          else {ball.x+=contact.nx*(contact.depth+NUDGE);ball.y+=contact.ny*(contact.depth+NUDGE);}
        }
      }
      if(ball.x<=ball.radius+NUDGE&&ball.vx<0)ball.vx=Math.abs(ball.vx);
      if(ball.x>=this.board.width-ball.radius-NUDGE&&ball.vx>0)ball.vx=-Math.abs(ball.vx);
      this.constrainVelocity(ball);
      if(this.remaining===0)return true;
    }
    if(paddleHit){
      const top=this.paddle.y-PADDLE_HALF_HEIGHT;
      if(Math.abs(ball.x-this.paddle.x)<=this.paddle.width/2+ball.radius&&ball.y+ball.radius>top&&ball.y<this.paddle.y){
        ball.y=top-ball.radius-NUDGE;
        if(ball.y<ball.radius){ball.y=this.paddle.y+PADDLE_HALF_HEIGHT+ball.radius+NUDGE;ball.vy=Math.abs(ball.vy);}
      }
    }
    ball.x=Math.max(ball.radius,Math.min(this.board.width-ball.radius,ball.x));ball.y=Math.max(ball.radius,ball.y);
    this.parkedBall={...ball};
    return ball.y-ball.radius<=this.board.height;
  }
}
