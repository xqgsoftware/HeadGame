import type {Vector} from './collision';
export const POWER_TYPES=['wide','multiball','slow','life','fireball','barrier','narrow'] as const;
export type PowerType=typeof POWER_TYPES[number];
export interface PowerDrop extends Vector {id:number;type:PowerType}
export const POWER_INFO:Record<PowerType,{label:string;symbol:string;color:string;seconds:number}>={
  wide:{label:'Wide paddle',symbol:'W',color:'#ffe1a0',seconds:12},
  narrow:{label:'Small paddle',symbol:'S',color:'#ffa68e',seconds:12},
  multiball:{label:'Multiball',symbol:'3',color:'#fff0d4',seconds:0},
  slow:{label:'Slow motion',symbol:'~',color:'#a9e3dd',seconds:8},
  life:{label:'Extra life',symbol:'+',color:'#c6e7ad',seconds:0},
  fireball:{label:'Fireball',symbol:'F',color:'#ff9a32',seconds:8},
  barrier:{label:'Bottom barrier',symbol:'B',color:'#e8b465',seconds:12},
};
export interface Effects {size:'wide'|'narrow'|null;sizeTime:number;slow:number;fireball:number;barrier:number}
export function freshEffects():Effects {return {size:null,sizeTime:0,slow:0,fireball:0,barrier:0};}
