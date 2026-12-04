import { BOARD_HEIGHT, BOARD_WIDTH } from './viewport';
import type { Viewport } from './viewport';

import { arcade } from './palette';
import { createLevel } from '../game/level';
import type { Brick } from '../game/level';
const previewBricks = createLevel(BOARD_WIDTH);
const palette = arcade.bricks;

export function drawPreview(ctx: CanvasRenderingContext2D, view: Viewport): void {
  ctx.resetTransform();
  ctx.fillStyle = arcade.background;
  ctx.fillRect(0, 0, view.backingWidth, view.backingHeight);
  ctx.setTransform(view.scale, 0, 0, view.scale, view.offsetX, view.offsetY);

  // An original static illustration, not a running or simulated game.
  ctx.fillStyle = arcade.grid;
  for (let x = 24; x < BOARD_WIDTH; x += 24) {
    for (let y = 24; y < BOARD_HEIGHT; y += 24) {
      ctx.beginPath();
      ctx.arc(x, y, 1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawBricks(ctx);

  ctx.save();
  ctx.strokeStyle = '#a77c4a';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 9]);
  ctx.beginPath();
  ctx.moveTo(420, 414);
  ctx.lineTo(499, 345);
  ctx.lineTo(548, 386);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = arcade.ball;
  ctx.beginPath();
  ctx.arc(548, 386, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowColor = arcade.paddle;
  ctx.shadowBlur = 18;
  ctx.fillStyle = arcade.paddle;
  ctx.beginPath();
  ctx.roundRect(352, 440, 136, 13, 6);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Suggest a head beneath the paddle without accessing the webcam.
  ctx.strokeStyle = '#c59a63';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(420, 414, 22, 0, Math.PI * 2);
  ctx.moveTo(420, 436);
  ctx.moveTo(398, 414);
  ctx.moveTo(398, 414);
  ctx.stroke();
}

export function drawBricks(ctx: CanvasRenderingContext2D, bricks:readonly Brick[]=previewBricks): void {
  for(const brick of bricks){
    if(!brick.alive)continue;
    ctx.fillStyle=palette[(brick.row+Math.floor((brick.id%8)/2))%palette.length]!;
    ctx.strokeStyle=arcade.outline;ctx.lineWidth=3;
    ctx.beginPath();ctx.roundRect(brick.x,brick.y,brick.width,brick.height,5);ctx.stroke();ctx.fill();
    ctx.fillStyle='#24120535';ctx.fillRect(brick.x+3,brick.y+brick.height-5,brick.width-6,3);
    ctx.fillStyle='#ffffff35';ctx.fillRect(brick.x+7,brick.y+4,brick.width-14,2);
    const hp=brick.hp??1;
    if(hp>1){ctx.fillStyle='#241205';for(let i=0;i<hp;i++)ctx.fillRect(brick.x+brick.width/2-hp*5+i*10,brick.y+brick.height-8,6,3);}
    if(hp<(brick.maxHp??1)){ctx.strokeStyle='#241205';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(brick.x+brick.width*.45,brick.y+2);ctx.lineTo(brick.x+brick.width*.55,brick.y+12);ctx.lineTo(brick.x+brick.width*.45,brick.y+brick.height-2);ctx.stroke();}
  }
}