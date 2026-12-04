import { boardForCamera, DEFAULT_BOARD } from '../render/viewport';
import type { BoardSize } from '../render/viewport';

export interface Point { x: number; y: number }
export interface Rect extends Point { width: number; height: number }
export interface Face extends Rect { confidence: number }

export function cameraToBoard(point: Point, videoWidth: number, videoHeight: number): Point {
  const board = boardForCamera(videoWidth, videoHeight);
  return { x: (1 - point.x) * board.width, y: point.y * board.height };
}
export function headPoint(face: Face, videoWidth: number, videoHeight: number): Point {
  // Put the paddle across the lower edge of the face, at the chin.
  return cameraToBoard({ x: face.x + face.width / 2, y: face.y + face.height }, videoWidth, videoHeight);
}
export function assistedPoint(raw: Point, anchor: Point, sensitivity: number, paddleWidth: number, board: BoardSize = DEFAULT_BOARD): Point {
  return {
    x: Math.max(paddleWidth / 2, Math.min(board.width - paddleWidth / 2, anchor.x + (raw.x - anchor.x) * sensitivity)),
    y: Math.max(6, Math.min(board.height - 6, anchor.y + (raw.y - anchor.y) * sensitivity)),
  };
}
export function calibrationHint(face: Face | null, point: Point | null, count: number, board: BoardSize = DEFAULT_BOARD): string {
  if (count > 1) return 'One player at a time. Ask anyone else to step out of view.';
  if (!face || !point) return 'Face the camera and move into the frame.';
  if (face.height < 0.04) return 'Your face is very small. Try more light or step slightly closer.';
  if (face.height > 0.5) return 'Move a little farther from the camera.';
  if (point.x < board.width * 0.1 || point.x > board.width * 0.9 ||
      point.y < board.height * 0.15 || point.y > board.height * 0.98) return 'Move your face toward the middle of the camera view to get ready.';
  return '';
}
