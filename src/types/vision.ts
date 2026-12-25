export type Point2D = { x: number; y: number };
export type HandFrame = Point2D[];
export type GestureState =
  | "NO_HAND"
  | "AIMING"
  | "PINCH_DWELL"
  | "TRIGGERED"
  | "ANALYZING"
  | "RESULT_OPEN"
  | "COOLDOWN";
export type CropRegion = { x: number; y: number; size: number };
