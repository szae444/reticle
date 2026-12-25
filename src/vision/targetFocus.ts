import type { Point2D } from "../types/vision";

const distance = (a: Point2D, b: Point2D) => Math.hypot(a.x - b.x, a.y - b.y);

export class TargetFocus {
  private candidate?: { point: Point2D; since: number };
  private previous?: Point2D;
  private lastRequest = -Infinity;
  private pending = false;
  private unavailable = false;
  private track: MediaStreamTrack;

  constructor(track: MediaStreamTrack) {
    this.track = track;
    const supported = navigator.mediaDevices?.getSupportedConstraints() as
      | (MediaTrackSupportedConstraints & { pointsOfInterest?: boolean })
      | undefined;
    const caps = track.getCapabilities?.() as
      (MediaTrackCapabilities & { focusMode?: string[] }) | undefined;
    this.unavailable =
      !supported?.pointsOfInterest || !caps?.focusMode?.includes("continuous");
  }

  get supported() {
    return !this.unavailable;
  }

  update(point: Point2D | undefined, now: number) {
    if (!point) {
      this.candidate = undefined;
      return;
    }
    if (this.unavailable || this.track.readyState !== "live") return;
    if (!this.candidate || distance(this.candidate.point, point) > 0.025) {
      this.candidate = { point, since: now };
      return;
    }
    if (
      this.pending ||
      now - this.candidate.since < 350 ||
      now - this.lastRequest < 1100 ||
      (this.previous && distance(this.previous, point) < 0.045)
    )
      return;

    this.pending = true;
    this.lastRequest = now;
    this.previous = point;
    const focus: MediaTrackConstraintSet & {
      focusMode: string;
      pointsOfInterest: Point2D[];
    } = {
      focusMode: "continuous",
      pointsOfInterest: [point],
    };
    const constraints = this.track.getConstraints();
    const advanced = (constraints.advanced ?? []).filter(
      (entry) => !("pointsOfInterest" in entry),
    );
    void this.track
      .applyConstraints({
        ...constraints,
        advanced: [...advanced, focus],
      })
      .then(() => {
        const settings = this.track.getSettings() as MediaTrackSettings & {
          pointsOfInterest?: Point2D[];
        };
        const applied = settings.pointsOfInterest?.[0];
        if (!applied || distance(applied, point) > 0.1) this.unavailable = true;
      })
      .catch(() => {
        this.unavailable = true;
      })
      .finally(() => {
        this.pending = false;
      });
  }
}
