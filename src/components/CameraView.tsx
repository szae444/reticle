import type { RefObject } from "react";
export function CameraView({
  video,
  front,
  zoom,
}: {
  video: RefObject<HTMLVideoElement | null>;
  front: boolean;
  zoom: number;
}) {
  return (
    <video
      ref={video}
      className={front ? "camera mirrored" : "camera"}
      style={{ transform: `scale(${front ? -zoom : zoom}, ${zoom})` }}
      playsInline
      muted
      autoPlay
    />
  );
}
