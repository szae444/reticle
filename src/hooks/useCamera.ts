import { useEffect, useRef, useState } from "react";
export function useCamera() {
  const video = useRef<HTMLVideoElement>(null),
    stream = useRef<MediaStream | null>(null),
    generation = useRef(0);
  const [front, setFront] = useState(false),
    [ready, setReady] = useState(false),
    [error, setError] = useState("");
  const stop = () => {
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
  };
  useEffect(() => {
    const visibility = () => {
      if (document.hidden) video.current?.pause();
      else void video.current?.play().catch(() => {});
    };
    document.addEventListener("visibilitychange", visibility);
    return () => {
      generation.current++;
      stop();
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);
  async function start(next = false) {
    const id = ++generation.current;
    setError("");
    setReady(false);
    stop();
    try {
      if (!isSecureContext)
        throw new Error(
          "Open RETICLE over trusted HTTPS to enable the camera.",
        );
      if (!navigator.mediaDevices)
        throw new Error(
          "Camera access is unavailable. Open this page directly in Safari.",
        );
      const input = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: next ? "user" : "environment" },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
      });
      if (id !== generation.current || !video.current) {
        input.getTracks().forEach((t) => t.stop());
        return;
      }
      stream.current = input;
      video.current.srcObject = input;
      await video.current.play();
      if (id === generation.current) {
        setFront(
          input.getVideoTracks()[0]?.getSettings().facingMode === "user" ||
            next,
        );
        setReady(true);
      }
    } catch (e) {
      if (id !== generation.current) return;
      stop();
      setError(
        e instanceof DOMException && e.name === "NotAllowedError"
          ? "Camera permission denied. Allow Camera in Safari website settings, then retry."
          : String(e),
      );
    }
  }
  return { video, front, ready, error, start };
}
