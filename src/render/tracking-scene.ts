import type { BoardSize, Viewport } from './viewport';
import type { Face, Point } from '../tracking/geometry';
import { cameraToBoard } from '../tracking/geometry';
import { drawBricks } from './preview';
import { arcade } from './palette';
import type { Presentation } from './presentation';
import { POWER_INFO } from '../game/powerups';
import type { BreakerGame } from '../game/breaker';

export interface TrackingScene {
  presentation?:Presentation; game: BreakerGame | null; board: BoardSize; video: HTMLVideoElement | null; point: Point | null; face: Face | null;
  paddleWidth: number; active: boolean; calibration: boolean; debug: boolean;
}
export function drawTrackingScene(ctx: CanvasRenderingContext2D, view: Viewport, scene: TrackingScene): void {
  const {width,height} = scene.board;
  ctx.resetTransform(); ctx.fillStyle = arcade.outside;
  ctx.fillRect(0, 0, view.backingWidth, view.backingHeight);
  ctx.setTransform(view.scale, 0, 0, view.scale, view.offsetX, view.offsetY);
  ctx.save();
  ctx.beginPath(); ctx.rect(0,0,width,height); ctx.clip();
  ctx.fillStyle = arcade.background; ctx.fillRect(0,0,width,height);
  if (scene.video && scene.video.readyState >= 2 && scene.video.videoWidth) {
    // The logical board has exactly the camera's aspect ratio: no inner bars or crop.
    ctx.save(); ctx.translate(width,0); ctx.scale(-1,1);
    ctx.drawImage(scene.video,0,0,width,height); ctx.restore();
    ctx.fillStyle = '#1a0d0618'; ctx.fillRect(0,0,width,height);
  }
  ctx.fillStyle = '#180e089c'; ctx.fillRect(0,0,width,226); drawBricks(ctx,scene.game?.bricks);
  if (scene.calibration) {
    ctx.save(); ctx.strokeStyle = arcade.guide; ctx.lineWidth = 2; ctx.setLineDash([6,8]);
    ctx.beginPath(); ctx.moveTo(width/2-14,height/2); ctx.lineTo(width/2+14,height/2);
    ctx.moveTo(width/2,height/2-14); ctx.lineTo(width/2,height/2+14); ctx.stroke(); ctx.restore();
  }
  if (scene.face && scene.video && scene.debug) {
    const upperLeft = cameraToBoard({x:scene.face.x+scene.face.width,y:scene.face.y},scene.video.videoWidth,scene.video.videoHeight);
    ctx.strokeStyle = arcade.face; ctx.lineWidth = 2;
    ctx.strokeRect(upperLeft.x,upperLeft.y,scene.face.width*width,scene.face.height*height);
  }
  scene.presentation?.drawTrails(ctx,(scene.game?.effects.fireball??0)>0);
  if (scene.point) {
    const paddleWidth=scene.game?.effectiveWidth(scene.paddleWidth)??scene.paddleWidth;
    const x=Math.max(paddleWidth/2,Math.min(width-paddleWidth/2,scene.point.x)),y=scene.point.y;
    ctx.fillStyle = scene.active ? arcade.paddle : arcade.paused;
    ctx.strokeStyle = arcade.outline; ctx.lineWidth = 4;
    ctx.shadowColor = arcade.outline; ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.roundRect(x-paddleWidth/2,y-6,paddleWidth,12,6);
    ctx.stroke(); ctx.fill(); ctx.shadowBlur = 0;
    ctx.fillStyle='#fff4d29c';ctx.fillRect(x-paddleWidth/2+9,y-3,Math.max(1,paddleWidth-18),2);
  }
  if(scene.game){
    const game=scene.game;
    if(game.effects.barrier>0){
      ctx.fillStyle='#ffe1a0';ctx.fillRect(0,height-18,width,5);
      ctx.strokeStyle=arcade.outline;ctx.lineWidth=2;ctx.strokeRect(0,height-18,width,5);
    }
    for(const drop of game.drops){
      const info=POWER_INFO[drop.type];
      ctx.fillStyle=info.color;ctx.strokeStyle=arcade.outline;ctx.lineWidth=3;
      ctx.beginPath();ctx.roundRect(drop.x-18,drop.y-15,36,30,9);ctx.stroke();ctx.fill();
      ctx.strokeStyle='#fff0d480';ctx.lineWidth=1;ctx.beginPath();ctx.roundRect(drop.x-14,drop.y-11,28,22,6);ctx.stroke();ctx.strokeStyle=arcade.outline;ctx.lineWidth=3;
      ctx.fillStyle=arcade.outline;ctx.font='bold 20px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.save();ctx.translate(drop.x,drop.y);
      if(scene.presentation&&!scene.presentation.reduced)ctx.rotate(Math.sin(scene.presentation.time*3+drop.id)*.08);
      ctx.fillText(info.symbol,0,0);ctx.restore();
      ctx.font='bold 12px system-ui';ctx.lineWidth=3;ctx.strokeText(info.label,drop.x,drop.y+25);
      ctx.fillStyle='#fff0d4';ctx.fillText(info.label,drop.x,drop.y+25);
    }
    for(const ball of game.balls){
      ctx.fillStyle=game.effects.fireball>0?'#ff9a32':arcade.ball;ctx.strokeStyle=arcade.outline;ctx.lineWidth=3;
      ctx.shadowColor=arcade.outline;ctx.shadowBlur=6;
      ctx.beginPath();ctx.arc(ball.x,ball.y,ball.radius,0,Math.PI*2);ctx.stroke();ctx.fill();ctx.shadowBlur=0;
      ctx.fillStyle='#fff8e9';ctx.beginPath();ctx.arc(ball.x-2,ball.y-2,2,0,Math.PI*2);ctx.fill();
      if(game.effects.fireball>0){
        ctx.fillStyle='#fff0d4';ctx.beginPath();ctx.arc(ball.x,ball.y,ball.radius*.45,0,Math.PI*2);ctx.fill();
      }
    }
  }
  scene.presentation?.draw(ctx,width,height);
  ctx.save();
  if(scene.presentation&&!scene.presentation.reduced&&scene.presentation.shake>0){const offset=Math.sin(scene.presentation.time*95)*1.5*scene.presentation.shake/.16;ctx.translate(offset,-offset*.5);}
  ctx.strokeStyle = '#ffffff50'; ctx.lineWidth = 2;
  ctx.strokeRect(1,1,width-2,height-2);
  ctx.restore();
  ctx.restore();
}
