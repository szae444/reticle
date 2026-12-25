import type { GestureState, HandFrame, Point2D } from "../types/vision";
export const distance = (a: Point2D, b: Point2D) =>
  Math.hypot(a.x - b.x, a.y - b.y);
export class GestureMachine {
  private pinch = -1;
  private last = -Infinity;
  private hold = -1;
  private held = "";
  private fired = false;
  private released = true;
  private cooldown = 0;
  dismiss(now: number) {
    this.cooldown = now + 800;
    this.pinch = -1;
  }
  update(
    hand: HandFrame | undefined,
    now: number,
    phase: "aim" | "busy" | "result",
    enter: number,
    release: number,
  ): {
    state: GestureState;
    progress: number;
    action?: "capture" | "dismiss" | "cycle";
  } {
    const report = (state: GestureState, progress = 0) => ({ state, progress });
    if (hand) this.last = now;
    if (phase === "busy") {
      this.pinch = -1;
      this.hold = -1;
      return report("ANALYZING");
    }
    if (!hand) {
      this.pinch = this.hold = -1;
      this.held = "";
      this.fired = false;
      return report(
        phase === "result"
          ? "RESULT_OPEN"
          : now - this.last > 250
            ? "NO_HAND"
            : "AIMING",
      );
    }
    const ratio =
      distance(hand[4], hand[8]) / Math.max(distance(hand[0], hand[5]), 0.001);
    if (ratio > release) {
      this.pinch = -1;
      this.released = true;
    }
    const extended = [8, 12, 16, 20].map(
      (i) => distance(hand[i], hand[0]) > distance(hand[i - 2], hand[0]) * 1.08,
    );
    const sign =
      phase === "result" && extended.every(Boolean) && ratio > 0.75
        ? "dismiss"
        : extended[0] &&
            extended[1] &&
            !extended[2] &&
            !extended[3] &&
            ratio > release
          ? "cycle"
          : "";
    if (sign !== this.held || this.hold < 0) {
      this.held = sign;
      this.hold = now;
      this.fired = false;
    }
    if (sign && !this.fired && now - this.hold >= 500) {
      this.fired = true;
      return {
        ...report(phase === "result" ? "RESULT_OPEN" : "AIMING"),
        action: sign,
      };
    }
    if (phase === "result") return report("RESULT_OPEN");
    if (now < this.cooldown) return report("COOLDOWN");
    if (this.released && ratio < enter && this.pinch < 0) this.pinch = now;
    if (this.pinch < 0) return report("AIMING");
    const progress = Math.min(1, (now - this.pinch) / 300);
    if (progress < 1) return report("PINCH_DWELL", progress);
    this.released = false;
    this.pinch = -1;
    return { ...report("TRIGGERED", 1), action: "capture" };
  }
}
