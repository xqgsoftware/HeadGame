import {describe,expect,it} from 'vitest';
import {projectFace,regionAroundFace,SEARCH_REGIONS} from '../src/tracking/regions';

describe('distant-face analysis regions',()=>{
  it('projects a zoomed detection back to the full unchanged camera frame',()=>{
    const face=projectFace({x:.25,y:.5,width:.2,height:.3,confidence:.9},{x:.2,y:.4,width:.4,height:.4});
    expect(face.x).toBeCloseTo(.3);expect(face.y).toBeCloseTo(.6);
    expect(face.width).toBeCloseTo(.08);expect(face.height).toBeCloseTo(.12);expect(face.confidence).toBe(.9);
  });
  it('keeps focus inside the frame even at the edges',()=>{
    for(const x of [0,.45,.95])for(const y of [0,.45,.95]){
      const region=regionAroundFace({x,y,width:.05,height:.05,confidence:.9});
      expect(region.x).toBeGreaterThanOrEqual(0);expect(region.y).toBeGreaterThanOrEqual(0);
      expect(region.x+region.width).toBeLessThanOrEqual(1);
      expect(region.y+region.height).toBeLessThanOrEqual(1);
    }
  });
  it('makes a small face large enough in its tracking crop',()=>{
    const face={x:.4,y:.5,width:.045,height:.07,confidence:.9};
    const region=regionAroundFace(face);
    expect(face.height/region.height).toBeCloseTo(.35);
  });
  it('covers small faces throughout the camera with overlapping search views',()=>{
    expect(SEARCH_REGIONS).toHaveLength(16);
    for(const x of [.02,.24,.46,.68,.9])for(const y of [.02,.24,.46,.68,.9]){
      expect(SEARCH_REGIONS.some(r=>x>=r.x&&y>=r.y&&x+.06<=r.x+r.width&&y+.06<=r.y+r.height)).toBe(true);
    }
  });
});
