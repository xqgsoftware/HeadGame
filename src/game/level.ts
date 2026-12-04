import type {Box} from './collision';
export interface Brick extends Box {
  id:number; row:number; alive:boolean; hp?:number; maxHp?:number;
}
export function createLevel(width:number,level=1):Brick[] {
  const columns=8,gap=12,margin=62,brickWidth=(width-margin*2-gap*(columns-1))/columns;
  const pattern=(Math.max(1,level)-1)%5, rows=pattern===0?3:4,bricks:Brick[]=[];
  for(let row=0;row<rows;row++)for(let column=0;column<columns;column++){
    const skip=pattern===0 ? (row===1&&column===3)||(row===2&&(column===2||column===5))
      : pattern===1 ? (row+column)%4===0
      : pattern===2 ? Math.abs(column-3.5)>row+1.5
      : pattern===3 ? (row%2===0 ? column===1||column===6 : column===3||column===4)
      : row===3&&(column===0||column===7);
    if(skip)continue;
    const hp=level===1?1:Math.min(3,1+(row===0?1:0)+(level>=4&&(column+row)%3===0?1:0));
    bricks.push({id:row*columns+column,row,alive:true,hp,maxHp:hp,
      x:margin+column*(brickWidth+gap),y:100+row*32,width:brickWidth,height:24});
  }
  return bricks;
}
