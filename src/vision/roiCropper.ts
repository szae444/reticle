import type { CropRegion, Point2D, HandFrame } from "../types/vision";
export function projection(
  w: number,
  h: number,
  vw: number,
  vh: number,
  mirror: boolean,
  zoom = 1,
) {
  const scale = Math.max(vw / w, vh / h) * zoom,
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
  viewport?: { width: number; height: number; zoom: number },
): CropRegion {
  const scale =
    viewport &&
    Math.max(viewport.width / w, viewport.height / h) * viewport.zoom;
  const visibleW = viewport && scale ? viewport.width / scale : w;
  const visibleH = viewport && scale ? viewport.height / scale : h;
  const zoom = viewport?.zoom ?? 1;
  const size = Math.max(
    1,
    Math.floor(
      Math.min((Math.min(w, h) * fraction) / zoom, visibleW, visibleH),
    ),
  );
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
  const minX = (w - visibleW) / 2;
  const minY = (h - visibleH) / 2;
  return {
    x: Math.round(Math.max(minX, Math.min(w - minX - size, x - size / 2))),
    y: Math.round(Math.max(minY, Math.min(h - minY - size, y - size / 2))),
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
