export interface MusicBeat {time:number;index:number}
export const MUSIC_STEP=60/108/4;
export const melody:readonly (number|null)[]=[
  69,null,72,76,null,72,79,76,67,null,71,74,null,71,76,74,
  65,null,69,72,null,69,76,72,67,null,71,74,79,76,74,71,
];
export const bass:readonly number[]=[45,43,41,43];
export const midi=(note:number):number=>440*2**((note-69)/12);
export class MusicClock {
  private next:number|null=null;
  private index=0;
  reset():void {this.next=null;this.index=0;}
  advance(now:number):MusicBeat[] {
    if(this.next===null||this.next<now-.1)this.next=now+.025;
    const beats:MusicBeat[]=[];
    while(this.next<now+.12&&beats.length<4){
      beats.push({time:this.next,index:this.index});this.next+=MUSIC_STEP;this.index=(this.index+1)%melody.length;
    }
    return beats;
  }
}
