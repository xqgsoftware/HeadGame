import type { Face, Rect } from './geometry';

export const FULL_FRAME: Rect = {x:0,y:0,width:1,height:1};

// Overlapping views let a distant face occupy enough of the detector input.
// These crops are for inference only: the player's preview is always the full frame.
export const SEARCH_REGIONS: readonly Rect[] = [0,.22,.44,.66].flatMap(y =>
  [0,.22,.44,.66].map(x => ({x,y,width:.34,height:.34})),
).sort((a,b) => Math.hypot(a.x+.17-.5,a.y+.17-.5)-Math.hypot(b.x+.17-.5,b.y+.17-.5));

export function projectFace(face: Face, region: Rect): Face {
  return {...face,x:region.x+face.x*region.width,y:region.y+face.y*region.height,
    width:face.width*region.width,height:face.height*region.height};
}
export function regionAroundFace(face: Face): Rect {
  const size=Math.max(.18,Math.min(.9,Math.max(face.width/.35,face.height/.35)));
  return {x:Math.max(0,Math.min(1-size,face.x+face.width/2-size/2)),
    y:Math.max(0,Math.min(1-size,face.y+face.height/2-size/2)),width:size,height:size};
}
