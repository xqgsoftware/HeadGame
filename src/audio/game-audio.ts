import type {GameEvent} from '../game/events';
import {MusicClock,melody,bass,midi} from './music';

export const MAX_VOICES=24;
type Channel='effects'|'music';
interface Voice {node:AudioScheduledSourceNode;gain:GainNode;channel:Channel}
const clamp=(value:number):number=>Number.isFinite(value)?Math.max(0,Math.min(1,value)):0;

export class GameAudio {
  enabled=true;
  effectsVolume=.55;
  musicVolume=.2;
  active=false;
  musicPlaying=false;
  problem='';
  private context:AudioContext|null=null;
  private effectsBus:GainNode|null=null;
  private musicBus:GainNode|null=null;
  private voices=new Set<Voice>();
  private clock=new MusicClock();
  private lastSound=new Map<string,number>();
  private noise:AudioBuffer|null=null;

  constructor(private readonly createContext:()=>AudioContext=()=>new AudioContext({latencyHint:'interactive'})){}
  get state():string {return this.context?.state??'not started';}
  get voiceCount():number {return this.voices.size;}
  async unlock():Promise<void> {
    if(!this.enabled)return;
    try{
      if(!this.context){
        const context=this.createContext();this.context=context;
        this.effectsBus=context.createGain();this.musicBus=context.createGain();
        this.effectsBus.gain.value=0;this.musicBus.gain.value=0;
        const master=context.createGain(),compressor=context.createDynamicsCompressor();
        master.gain.value=.55;compressor.threshold.value=-18;compressor.knee.value=12;
        compressor.ratio.value=4;compressor.attack.value=.003;compressor.release.value=.15;
        this.effectsBus.connect(master);this.musicBus.connect(master);master.connect(compressor);compressor.connect(context.destination);
        this.updateGains();
      }
      const context=this.context;
      if(context.state!=='running')await context.resume();
      if(this.context!==context)return;
      this.problem=context.state==='running'?'':'Your browser paused sound. Toggle sound off and on to enable it.';
    }catch{this.problem='Audio unavailable. You can keep playing silently.';}
  }
  setEnabled(enabled:boolean):void {
    this.enabled=enabled;
    if(!enabled){this.clearVoices();this.clock.reset();}
    this.updateGains();
  }
  setVolumes(effects:number,music:number):void {
    this.effectsVolume=clamp(effects);this.musicVolume=clamp(music);
    if(!this.effectsVolume)this.clearVoices('effects');
    if(!this.musicVolume)this.clearVoices('music');
    this.updateGains();
  }
  setActive(active:boolean):void {
    if(this.active===active)return;
    this.active=active;
    if(!active){this.clearVoices();this.clock.reset();}
    this.updateGains();
  }
  setMusicPlaying(playing:boolean):void {
    if(this.musicPlaying===playing)return;
    this.musicPlaying=playing;
    if(!playing)this.clearVoices('music');
    this.clock.reset();this.updateGains();
  }
  reset():void {this.clearVoices();this.clock.reset();this.lastSound.clear();}
  stop():void {
    this.setActive(false);this.reset();
    const context=this.context;this.context=null;this.effectsBus=this.musicBus=null;this.noise=null;
    this.musicPlaying=false;
    if(context)void context.close().catch(()=>{});
  }
  private updateGains():void {
    if(!this.context)return;
    const now=this.context.currentTime,on=this.enabled&&this.active;
    for(const [bus,value] of [[this.effectsBus,on?this.effectsVolume*.65:0],[this.musicBus,on&&this.musicPlaying?this.musicVolume*.35:0]] as const){
      if(!bus)continue;const current=bus.gain.value;
      bus.gain.cancelScheduledValues(now);bus.gain.setValueAtTime(current,now);bus.gain.linearRampToValueAtTime(value,now+.01);
    }
  }
  private clearVoices(channel?:Channel):void {
    for(const voice of [...this.voices]){
      if(channel&&voice.channel!==channel)continue;
      try{voice.node.stop();}catch{/* Already ended. */}
      voice.node.disconnect();voice.gain.disconnect();this.voices.delete(voice);
    }
  }
  private addVoice(node:AudioScheduledSourceNode,channel:Channel,time:number,duration:number,level:number):void {
    const context=this.context,bus=channel==='music'?this.musicBus:this.effectsBus;
    if(!context||!bus)return;
    const gain=context.createGain(),voice={node,gain,channel};
    gain.gain.setValueAtTime(.0001,time);gain.gain.exponentialRampToValueAtTime(Math.max(.0002,level),time+.005);
    gain.gain.exponentialRampToValueAtTime(.0001,time+duration);
    node.connect(gain);gain.connect(bus);this.voices.add(voice);
    node.onended=()=>{node.disconnect();gain.disconnect();this.voices.delete(voice);};
    node.start(time);node.stop(time+duration+.01);
  }
  private tone(channel:Channel,freq:number,end:number,duration:number,type:OscillatorType='triangle',delay=0,level=.28):void {
    const context=this.context;
    if(!context||context.state!=='running'||!this.active||!this.enabled||this.voices.size>=MAX_VOICES)return;
    if(channel==='music'?!this.musicVolume:!this.effectsVolume)return;
    const time=context.currentTime+Math.max(0,delay),oscillator=context.createOscillator();
    oscillator.type=type;oscillator.frequency.setValueAtTime(freq,time);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(20,end),time+duration);
    this.addVoice(oscillator,channel,time,duration,level);
  }
  consume(events:readonly GameEvent[]):void {
    const context=this.context;
    if(!this.active||!this.enabled||!this.effectsVolume||!context||context.state!=='running')return;
    for(const event of events){
      const now=context.currentTime,interval=event.kind==='wall'?.07:event.kind==='brick'?.045:.06;
      if(now-(this.lastSound.get(event.kind)??-Infinity)<interval)continue;
      this.lastSound.set(event.kind,now);
      switch(event.kind){
        case 'wall':this.tone('effects',280,220,.045,'sine',0,.18);break;
        case 'paddle':this.tone('effects',430,740,.085,'triangle');break;
        case 'damage':this.tone('effects',180,320,.06,'triangle',0,.22);break;
        case 'brick':this.tone('effects',540+(event.combo??1)*70,860,.095,'square',0,.18);break;
        case 'barrier':this.tone('effects',130,460,.14,'sine');break;
        case 'launch':this.tone('effects',220,680,.19,'triangle');break;
        case 'countdown':this.tone('effects',event.value===1?620:430,430,.055,'sine',0,.2);break;
        case 'miss':this.tone('effects',230,85,.28,'triangle');break;
        case 'collect':
          for(const [i,note] of [72,76,81].entries())this.tone('effects',midi(note),midi(note),.13,'triangle',i*.065,.23);
          break;
        case 'clear':
          for(const [i,note] of [69,72,76,81].entries())this.tone('effects',midi(note),midi(note),.3,'triangle',i*.09,.24);
          break;
        case 'over':
          for(const [i,note] of [57,53,45].entries())this.tone('effects',midi(note),midi(note),.25,'triangle',i*.13,.26);
          break;
        case 'finish':
          for(const [i,note] of [76,72,69].entries())this.tone('effects',midi(note),midi(note),.24,'triangle',i*.1,.25);
          break;
      }
    }
  }
  tick():void {
    const context=this.context;
    if(!context||context.state!=='running'||!this.enabled||!this.active||!this.musicPlaying)return;
    for(const beat of this.clock.advance(context.currentTime)){
      const note=melody[beat.index],delay=Math.max(0,beat.time-context.currentTime);
      if(note!==null&&note!==undefined)this.tone('music',midi(note),midi(note),.105,'triangle',delay,.19);
      if(beat.index%8===0)this.tone('music',midi(bass[Math.floor(beat.index/8)]!),midi(bass[Math.floor(beat.index/8)]!),.37,'sine',delay,.3);
      if(beat.index%4===2&&this.musicVolume&&this.voices.size<MAX_VOICES){
        if(!this.noise){
          this.noise=context.createBuffer(1,Math.floor(context.sampleRate*.035),context.sampleRate);
          const samples=this.noise.getChannelData(0);let seed=12345;
          for(let i=0;i<samples.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;samples[i]=(seed/4294967296*2-1)*.35;}
        }
        const noise=context.createBufferSource();noise.buffer=this.noise;
        this.addVoice(noise,'music',beat.time,.03,.055);
      }
    }
  }
}
