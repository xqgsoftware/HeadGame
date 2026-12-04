export const PHYSICS_STEP=1/60;
export class SimulationClock {
  private last:number|null=null;
  private accumulator=0;
  advance(now:number,active:boolean,step:(dt:number)=>void):number {
    if(this.last===null || !active){this.last=now;this.accumulator=0;return 0;}
    this.accumulator+=Math.max(0,Math.min(.1,(now-this.last)/1000));this.last=now;
    let count=0;
    while(this.accumulator>=PHYSICS_STEP-1e-9 && count<6){
      step(PHYSICS_STEP);this.accumulator-=PHYSICS_STEP;count++;
    }
    if(count===6)this.accumulator=0;
    return count;
  }
  reset():void {this.last=null;this.accumulator=0;}
}
