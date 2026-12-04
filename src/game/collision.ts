export interface Vector {x:number;y:number}
export interface Box extends Vector {width:number;height:number}
export interface Hit {time:number;nx:number;ny:number;depth:number}
const EPS=1e-8;

// Exact continuous circle/AABB test: four face planes and four rounded corners.
export function sweepCircle(p:Vector,v:Vector,r:number,box:Box,duration:number):Hit|null {
  const right=box.x+box.width,bottom=box.y+box.height;
  const closestX=Math.max(box.x,Math.min(right,p.x)),closestY=Math.max(box.y,Math.min(bottom,p.y));
  const dx=p.x-closestX,dy=p.y-closestY,dist=Math.hypot(dx,dy);
  if(dist<r-EPS) {
    if(dist>EPS)return {time:0,nx:dx/dist,ny:dy/dist,depth:r-dist};
    const sides=[{d:p.x-box.x,nx:-1,ny:0},{d:right-p.x,nx:1,ny:0},{d:p.y-box.y,nx:0,ny:-1},{d:bottom-p.y,nx:0,ny:1}];
    sides.sort((a,b)=>a.d-b.d);const side=sides[0]!;
    return {time:0,nx:side.nx,ny:side.ny,depth:r+side.d};
  }
  let best:Hit|null=null;
  function candidate(time:number,nx:number,ny:number):void {
    if(time < -EPS || time>duration+EPS || v.x*nx+v.y*ny>=-EPS)return;
    const t=Math.max(0,time);
    if(!best || t<best.time)best={time:t,nx,ny,depth:0};
  }
  if(v.x>EPS){const t=(box.x-r-p.x)/v.x,y=p.y+v.y*t;if(y>=box.y-EPS&&y<=bottom+EPS)candidate(t,-1,0);}
  if(v.x<-EPS){const t=(right+r-p.x)/v.x,y=p.y+v.y*t;if(y>=box.y-EPS&&y<=bottom+EPS)candidate(t,1,0);}
  if(v.y>EPS){const t=(box.y-r-p.y)/v.y,x=p.x+v.x*t;if(x>=box.x-EPS&&x<=right+EPS)candidate(t,0,-1);}
  if(v.y<-EPS){const t=(bottom+r-p.y)/v.y,x=p.x+v.x*t;if(x>=box.x-EPS&&x<=right+EPS)candidate(t,0,1);}
  const speed2=v.x*v.x+v.y*v.y;
  if(speed2>EPS)for(const [x,y,sx,sy] of [[box.x,box.y,-1,-1],[right,box.y,1,-1],[box.x,bottom,-1,1],[right,bottom,1,1]] as const){
    const ox=p.x-x,oy=p.y-y,b=2*(ox*v.x+oy*v.y),c=ox*ox+oy*oy-r*r;
    const discriminant=b*b-4*speed2*c;if(discriminant<0)continue;
    const t=(-b-Math.sqrt(discriminant))/(2*speed2);
    const hx=p.x+v.x*t-x,hy=p.y+v.y*t-y;
    if(hx*sx>=-EPS&&hy*sy>=-EPS)candidate(t,hx/r,hy/r);
  }
  return best;
}
