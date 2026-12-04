export const BOARD_WIDTH = 960;
export const BOARD_HEIGHT = 540;
export interface BoardSize { width: number; height: number }
export const DEFAULT_BOARD: BoardSize = { width: BOARD_WIDTH, height: BOARD_HEIGHT };

// Keep the complete camera image and the complete playfield in the same proportions.
export function boardForCamera(width: number, height: number): BoardSize {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return { ...DEFAULT_BOARD };
  return { width: BOARD_WIDTH, height: BOARD_WIDTH * height / width };
}
export interface Viewport {
  backingWidth: number; backingHeight: number;
  scale: number; offsetX: number; offsetY: number;
}
export function createViewport(width: number, height: number, pixelRatio: number, board: BoardSize = DEFAULT_BOARD): Viewport {
  const ratio = Number.isFinite(pixelRatio) ? Math.min(2, Math.max(1, pixelRatio)) : 1;
  const backingWidth = Math.max(1, Math.round(width * ratio));
  const backingHeight = Math.max(1, Math.round(height * ratio));
  const scale = Math.min(backingWidth / board.width, backingHeight / board.height);
  return { backingWidth, backingHeight, scale,
    offsetX: (backingWidth - board.width * scale) / 2,
    offsetY: (backingHeight - board.height * scale) / 2 };
}
