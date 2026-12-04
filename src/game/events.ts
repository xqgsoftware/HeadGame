import type {PowerType} from './powerups';
export type EventKind='damage'|'brick'|'paddle'|'wall'|'barrier'|'collect'|'launch'|'countdown'|'miss'|'clear'|'over'|'finish';
export interface GameEvent {
  kind:EventKind; x:number; y:number; value?:number; combo?:number;
  width?:number; height?:number; color?:number; power?:PowerType;
}
