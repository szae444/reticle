import type { RefObject } from "react";
export function CameraView({
  video,
  front,
}: {
  video: RefObject<HTMLVideoElement | null>;
  front: boolean;
}) {
  return (
    <video
      ref={video}
      className={front ? "camera mirrored" : "camera"}
      playsInline
      muted
      autoPlay
    />
  );
}
