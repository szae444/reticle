import { useEffect, useRef, type RefObject } from "react";
import { createTracker } from "../vision/handTracker";
import { GestureMachine } from "../vision/gestureStateMachine";
import { OneEuroFilter } from "../vision/oneEuroFilter";
import { HandZoom } from "../vision/handZoom";
import { TargetFocus } from "../vision/targetFocus";
import { createDetailSampler } from "../vision/targetDetail";
import { projection, region } from "../vision/roiCropper";
import type { HandFrame, CropRegion } from "../types/vision";
type Options = {
  video: RefObject<HTMLVideoElement | null>;
  canvas: RefObject<HTMLCanvasElement | null>;
  active: boolean;
  lowMemory: boolean;
  front: boolean;
  zoom: number;
  setZoom: (value: number) => void;
  focusStatus: (status: "target" | "auto") => void;
  focusHint: (message: string | null) => void;
  phase: "aim" | "busy" | "result";
  fraction: number;
  enter: number;
  release: number;
  debug: boolean;
  locked: CropRegion | null;
  capture: (r: CropRegion) => void;
  dismiss: () => void;
  cycle: () => void;
  fps: (n: number) => void;
  error: (s: string) => void;
};
export function useReticleLoop(options: Options) {
  const latest = useRef(options);
  latest.current = options;
  const target = useRef<CropRegion | null>(null),
    machine = useRef(new GestureMachine());
  useEffect(() => {
    if (!options.active) return;
    let dead = false,
      raf = 0,
      tracker: Awaited<ReturnType<typeof createTracker>> | undefined;
    let time = -1,
      sample = -Infinity,
      count = 0,
      report = performance.now(),
      seen = -Infinity;
    let hand: HandFrame | undefined, tip: { x: number; y: number } | undefined;
    const filter = new OneEuroFilter();
    const handZoom = new HandZoom();
    let focus: TargetFocus | undefined;
    let focusTrack: MediaStreamTrack | undefined;
    let reportedFocus: "target" | "auto" | undefined;
    let zooming = false;
    const sampleDetail = createDetailSampler();
    let lastDetail = -Infinity;
    let state = machine.current.update(undefined, 0, "aim", 0.35, 0.48);
    void createTracker(options.lowMemory)
      .then((value) => {
        if (dead) value.close();
        else tracker = value;
      })
      .catch(() => {
        if (!dead)
          latest.current.error(
            "Hand tracking failed to load. You can still use the manual shutter.",
          );
      });
    function draw(now: number) {
      raf = 0;
      if (dead || document.hidden) return;
      raf = requestAnimationFrame(draw);
      const o = latest.current,
        v = o.video.current,
        c = o.canvas.current;
      if (!v || !c || v.readyState < 2 || !v.videoWidth) return;
      let zoom = o.zoom;
      if (
        tracker &&
        v.currentTime !== time &&
        now - sample >= 1000 / (o.phase === "aim" ? 30 : 15) - 1
      ) {
        time = v.currentTime;
        sample = now;
        try {
          hand = tracker.detectForVideo(v, now).landmarks[0];
          count++;
        } catch {
          tracker.close();
          tracker = undefined;
          hand = undefined;
          tip = undefined;
          o.error(
            "Hand tracking stopped. Use the shutter or relaunch the camera.",
          );
        }
        if (hand) {
          tip = filter.update(hand[8], now);
          seen = now;
        } else if (now - seen > 250) {
          tip = undefined;
          filter.reset();
        }
        const gesture = handZoom.update(
          o.phase === "aim" ? hand : undefined,
          now,
          zoom,
          o.release,
        );
        zoom = gesture.zoom;
        zooming = gesture.engaged;
        if (zoom !== o.zoom) o.setZoom(zoom);
        state = machine.current.update(
          gesture.engaged ? undefined : hand,
          now,
          o.phase,
          o.enter,
          o.release,
        );
        if (state.action === "dismiss") o.dismiss();
        if (state.action === "cycle") o.cycle();
      }
      target.current = region(
        v.videoWidth,
        v.videoHeight,
        o.fraction,
        tip,
        hand,
        { width: c.clientWidth, height: c.clientHeight, zoom },
      );
      const track = (v.srcObject as MediaStream | null)?.getVideoTracks()[0];
      if (track !== focusTrack) {
        focusTrack = track;
        focus = track ? new TargetFocus(track) : undefined;
      }
      const focusStatus = focus?.supported ? "target" : "auto";
      if (reportedFocus !== focusStatus) {
        reportedFocus = focusStatus;
        o.focusStatus(focusStatus);
      }
      const rFocus = target.current;
      if (now - lastDetail >= 350) {
        lastDetail = now;
        o.focusHint(
          focusStatus === "auto" && hand && !zooming && o.phase === "aim"
            ? sampleDetail(v, rFocus)
            : null,
        );
      }
      focus?.update(
        hand && tip && !zooming && o.phase === "aim"
          ? {
              x: (rFocus.x + rFocus.size / 2) / v.videoWidth,
              y: (rFocus.y + rFocus.size / 2) / v.videoHeight,
            }
          : undefined,
        now,
      );
      if (state.action === "capture") {
        state = { state: "ANALYZING", progress: 0 };
        o.capture(target.current);
      }
      if (now - report >= 1000) {
        o.fps(Math.round((count * 1000) / (now - report)));
        count = 0;
        report = now;
      }
      const w = c.clientWidth,
        h = c.clientHeight,
        dpr = Math.min(devicePixelRatio, 2);
      if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
        c.width = Math.round(w * dpr);
        c.height = Math.round(h * dpr);
      }
      const ctx = c.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const proj = projection(v.videoWidth, v.videoHeight, w, h, o.front, zoom);
      const r = o.phase === "busy" && o.locked ? o.locked : target.current;
      const a = proj.point({ x: r.x, y: r.y }),
        size = r.size * proj.scale;
      const left = o.front ? a.x - size : a.x;
      const pinching = state.state === "PINCH_DWELL" && o.phase === "aim";
      ctx.strokeStyle =
        o.phase === "busy" ? "#22c55e" : pinching ? "#f59e0b" : "#fff";
      ctx.lineWidth = 1;
      ctx.globalAlpha =
        o.phase === "busy"
          ? 0.65 + 0.3 * Math.sin(now / 140)
          : tip
            ? 0.8
            : 0.45;
      ctx.setLineDash(o.phase === "busy" ? [] : [4, 5]);
      ctx.strokeRect(left, a.y, size, size);
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
      if (tip) {
        const p = proj.point({
          x: tip.x * v.videoWidth,
          y: tip.y * v.videoHeight,
        });
        ctx.beginPath();
        for (const [x, y] of [
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
        ]) {
          ctx.moveTo(p.x + 6 * x, p.y + 13 * y);
          ctx.lineTo(p.x + 13 * x, p.y + 13 * y);
          ctx.lineTo(p.x + 13 * x, p.y + 6 * y);
        }
        ctx.stroke();
        if (pinching) {
          ctx.beginPath();
          ctx.arc(
            p.x,
            p.y,
            21,
            -Math.PI / 2,
            -Math.PI / 2 + 2 * Math.PI * state.progress,
          );
          ctx.stroke();
        }
      }
      if (o.debug && hand) {
        for (const chain of [
          [0, 1, 2, 3, 4],
          [0, 5, 6, 7, 8],
          [5, 9, 10, 11, 12],
          [9, 13, 14, 15, 16],
          [13, 17, 18, 19, 20],
          [17, 0],
        ]) {
          ctx.beginPath();
          chain.forEach((i, j) => {
            const p = proj.point({
              x: hand![i].x * v.videoWidth,
              y: hand![i].y * v.videoHeight,
            });
            if (j) ctx.lineTo(p.x, p.y);
            else ctx.moveTo(p.x, p.y);
          });
          ctx.stroke();
        }
      }
    }
    const visibility = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      tip = undefined;
      hand = undefined;
      filter.reset();
      handZoom.reset();
      zooming = false;
      focus?.update(undefined, performance.now());
      machine.current.dismiss(performance.now());
      if (!document.hidden) raf = requestAnimationFrame(draw);
    };
    document.addEventListener("visibilitychange", visibility);
    raf = requestAnimationFrame(draw);
    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      tracker?.close();
      target.current = null;
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [options.active, options.lowMemory, options.video, options.canvas]);
  return { target, cooldown: () => machine.current.dismiss(performance.now()) };
}
