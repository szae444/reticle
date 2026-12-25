import type { RefObject } from "react";
export function HudCanvas({
  canvas,
}: {
  canvas: RefObject<HTMLCanvasElement | null>;
}) {
  return <canvas ref={canvas} className="hud" aria-hidden="true" />;
}
