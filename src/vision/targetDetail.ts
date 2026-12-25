import type { CropRegion } from "../types/vision";

export function createDetailSampler() {
  const canvas = document.createElement("canvas");
  const size = 64;
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  return (video: HTMLVideoElement, crop: CropRegion) => {
    if (!ctx) return null;
    ctx.drawImage(
      video,
      crop.x,
      crop.y,
      crop.size,
      crop.size,
      0,
      0,
      size,
      size,
    );
    const { data } = ctx.getImageData(0, 0, size, size);
    const light = (i: number) =>
      (data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) / 256;
    let mean = 0;
    let edges = 0;
    for (let y = 1; y < size; y++)
      for (let x = 1; x < size; x++) {
        const i = (y * size + x) * 4;
        const value = light(i);
        mean += value;
        edges +=
          Math.abs(value - light(i - 4)) +
          Math.abs(value - light(i - size * 4));
      }
    const samples = (size - 1) ** 2;
    if (mean / samples < 36) return "More light may help.";
    if (edges / (2 * samples) < 3.5)
      return "Low detail. Center the target and move back a little if it looks blurry.";
    return null;
  };
}
