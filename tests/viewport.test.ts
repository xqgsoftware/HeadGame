import { describe, expect, it } from 'vitest';
import { boardForCamera, createViewport } from '../src/render/viewport';

describe('board viewport', () => {
  it('fills a 16:9 canvas without margins', () => {
    expect(createViewport(960, 540, 1)).toEqual({
      backingWidth: 960, backingHeight: 540, scale: 1, offsetX: 0, offsetY: 0,
    });
  });
  it('keeps the board proportions and centers it in a taller window', () => {
    const view = createViewport(960, 720, 1);
    expect(view.scale).toBe(1);
    expect(view.offsetX).toBe(0);
    expect(view.offsetY).toBe(90);
  });
  it('centers a board inside a wider fullscreen window', () => {
    const view = createViewport(1200, 540, 1);
    expect(view.scale).toBe(1);
    expect(view.offsetX).toBe(120);
    expect(view.offsetY).toBe(0);
  });
  it('caps the pixel density to keep canvas memory bounded', () => {
    expect(createViewport(960, 540, 4)).toEqual(createViewport(960, 540, 2));
  });
  it('does not allocate an empty backing canvas when temporarily hidden', () => {
    const view = createViewport(0, 0, 1);
    expect(view.backingWidth).toBe(1);
    expect(view.backingHeight).toBe(1);
    expect(view.scale).toBeGreaterThan(0);
  });
});

it.each([[640,480],[1280,720],[480,640]])('uses one aspect ratio for camera %ix%i and the complete board', (width,height) => {
  const board=boardForCamera(width,height);
  expect(board.width / board.height).toBeCloseTo(width / height);
  const view=createViewport(width,height,1,board);
  expect(view.offsetX).toBeCloseTo(0); expect(view.offsetY).toBeCloseTo(0);
  expect(board.width*view.scale).toBeCloseTo(width);
  expect(board.height*view.scale).toBeCloseTo(height);
});
it('keeps any fullscreen margins outside both camera and game', () => {
  const board=boardForCamera(640,480), view=createViewport(1920,1080,1,board);
  expect(board).toEqual({width:960,height:720});
  expect(view.scale).toBe(1.5); expect(view.offsetX).toBe(240); expect(view.offsetY).toBe(0);
});
it('uses the default preview for missing camera metadata', () => {
  expect(boardForCamera(0,0)).toEqual({width:960,height:540});
});