import { distance } from "./gestureStateMachine";
import type { HandFrame } from "../types/vision";

export const clampZoom = (value: number) => Math.max(1, Math.min(3, value));

export class HandZoom {
  private anchor: { y: number; zoom: number; time: number } | undefined;

  reset() {
    this.anchor = undefined;
  }

  update(
    hand: HandFrame | undefined,
    time: number,
    zoom: number,
    release: number,
  ) {
    const raised = (i: number) =>
      hand &&
      distance(hand[i], hand[0]) > distance(hand[i - 2], hand[0]) * 1.08;
    const pose =
      hand &&
      raised(8) &&
      raised(12) &&
      raised(16) &&
      !raised(20) &&
      distance(hand[4], hand[8]) / Math.max(0.001, distance(hand[0], hand[5])) >
        release;
    if (!pose || !hand) {
      this.reset();
      return { engaged: false, zoom };
    }
    const y = hand[0].y;
    this.anchor ??= { y, zoom, time };
    if (time - this.anchor.time < 250) return { engaged: true, zoom };
    const delta = this.anchor.y - y;
    const offset = Math.sign(delta) * Math.max(0, Math.abs(delta) - 0.025);
    const target = clampZoom(this.anchor.zoom * Math.pow(2, offset * 5));
    return {
      engaged: true,
      zoom:
        Math.abs(target - zoom) < 0.005 ? target : zoom + 0.3 * (target - zoom),
    };
  }
}
