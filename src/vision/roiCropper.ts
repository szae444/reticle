import type { CropRegion, Point2D, HandFrame } from "../types/vision";
export function projection(
  w: number,
  h: number,
  vw: number,
  vh: number,
  mirror: boolean,
) {
  const scale = Math.max(vw / w, vh / h),
    x = (vw - w * scale) / 2,
    y = (vh - h * scale) / 2;
  return {
    scale,
    point: (p: Point2D) => ({
      x: mirror ? vw - (x + p.x * scale) : x + p.x * scale,
      y: y + p.y * scale,
    }),
  };
}
export function region(
  w: number,
  h: number,
  fraction: number,
  tip?: Point2D,
  hand?: HandFrame,
): CropRegion {
  const size = Math.max(1, Math.round(Math.min(w, h) * fraction));
  let x = tip ? tip.x * w : w / 2,
    y = tip ? tip.y * h : h / 2;
  if (tip && hand) {
    const dx = (hand[8].x - hand[5].x) * w,
      dy = (hand[8].y - hand[5].y) * h;
    const shift =
      (0.35 *
        Math.hypot((hand[0].x - hand[5].x) * w, (hand[0].y - hand[5].y) * h)) /
      Math.max(1, Math.hypot(dx, dy));
    x += dx * shift;
    y += dy * shift;
  }
  return {
    x: Math.round(Math.max(0, Math.min(w - size, x - size / 2))),
    y: Math.round(Math.max(0, Math.min(h - size, y - size / 2))),
    size,
  };
}
export function crop(video: HTMLVideoElement, r: CropRegion) {
  if (video.readyState < 2) throw new Error("Wait for the camera preview.");
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = Math.min(512, r.size);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Camera crop is unavailable.");
  ctx.drawImage(
    video,
    r.x,
    r.y,
    r.size,
    r.size,
    0,
    0,
    canvas.width,
    canvas.height,
  );
  return canvas.toDataURL("image/jpeg", 0.85);
}
