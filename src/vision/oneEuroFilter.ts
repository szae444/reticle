import type { Point2D } from "../types/vision";
export class OneEuroFilter {
  private previous?: Point2D;
  private filtered?: Point2D;
  private velocity = { x: 0, y: 0 };
  private time = 0;
  reset() {
    this.previous = undefined;
  }
  update(point: Point2D, time: number): Point2D {
    if (!this.previous || !this.filtered) {
      this.previous = this.filtered = point;
      this.time = time;
      this.velocity = { x: 0, y: 0 };
      return point;
    }
    const dt = Math.max((time - this.time) / 1000, 0.001);
    const alpha = (cutoff: number) => 1 / (1 + 1 / (2 * Math.PI * cutoff * dt));
    const next = { ...point };
    for (const axis of ["x", "y"] as const) {
      this.velocity[axis] +=
        alpha(1) *
        ((point[axis] - this.previous[axis]) / dt - this.velocity[axis]);
      next[axis] =
        this.filtered[axis] +
        alpha(1.2 + 0.015 * Math.abs(this.velocity[axis])) *
          (point[axis] - this.filtered[axis]);
    }
    this.previous = point;
    this.time = time;
    return (this.filtered = next);
  }
}
