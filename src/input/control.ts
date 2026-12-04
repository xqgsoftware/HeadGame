import type { Point } from '../tracking/geometry';

// Shared input contract for the later game simulation.
export interface PaddleInput {
  source: 'head' | 'mouse';
  position: Point;
  active: boolean;
  width: number;
}
