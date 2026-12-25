import { useEffect, useRef, useState } from "react";
import { CameraView } from "./components/CameraView";
import { HudCanvas } from "./components/HudCanvas";
import { TopStatusBar } from "./components/TopStatusBar";
import { ModePillBar } from "./components/ModePillBar";
import { ResultSheet } from "./components/ResultSheet";
import {
  SettingsDrawer,
  defaults,
  type Config,
} from "./components/SettingsDrawer";
import { OnboardingOverlay } from "./components/OnboardingOverlay";
import { useCamera } from "./hooks/useCamera";
import { useReticleLoop } from "./hooks/useReticleLoop";
import { crop, region } from "./vision/roiCropper";
import { ollama } from "./ai/ollamaProvider";
import { checkGPU, webgpu } from "./ai/webgpuProvider";
import { lite } from "./ai/liteProvider";
import {
  litePresets,
  presets,
  type AnalysisResult,
  type PromptPreset,
  type VLMProvider,
} from "./types/ai";
import type { CropRegion } from "./types/vision";
import { unlockSound, tick } from "./utils/soundFeedback";
import { stopSpeech } from "./utils/speech";
const pendingAnalysis = "reticle-analysis-in-progress";

function consumeInterruptedAnalysis() {
  try {
    const interrupted = sessionStorage.getItem(pendingAnalysis) === "1";
    sessionStorage.removeItem(pendingAnalysis);
    return interrupted;
  } catch {
    return false;
  }
}
export default function App() {
  const publicBuild = import.meta.env.MODE === "pages";
  const mobileApple =
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const camera = useCamera(),
    canvas = useRef<HTMLCanvasElement>(null),
    job = useRef<AbortController | null>(null),
    gpu = useRef<VLMProvider | null>(null);
  const [config, setConfig] = useState<Config>(() => {
    let saved: Partial<Config> = {};
    try {
      saved = JSON.parse(localStorage.getItem("reticle-settings") || "{}");
    } catch {
      /* Use defaults. */
    }
    return {
      ...defaults,
      ...saved,
      ...(publicBuild ? { mode: "lite" as const } : {}),
    };
  });
  const [preset, setPreset] = useState<PromptPreset>("Identify"),
    [focusStatus, setFocusStatus] = useState<"target" | "auto">("auto"),
    [focusHint, setFocusHint] = useState<string | null>(null),
    [zoom, setZoom] = useState(1),
    [settings, setSettings] = useState(false),
    [starting, setStarting] = useState(false);
  const [fps, setFps] = useState(0),
    [stage, setStage] = useState(""),
    [progress, setProgress] = useState<number | null>(null),
    [error, setError] = useState(() =>
      consumeInterruptedAnalysis()
        ? "The browser reloaded during analysis. Close other tabs, then reopen the viewfinder and try once more. If it returns here again, try RETICLE on another WebGPU device."
        : "",
    ),
    [trackerError, setTrackerError] = useState("");
  const [busy, setBusy] = useState(false),
    [locked, setLocked] = useState<CropRegion | null>(null),
    [toast, setToast] = useState("");
  const [result, setResult] = useState<{
    data: AnalysisResult;
    image: string;
    ms: number;
    preset: PromptPreset;
  } | null>(null);
  const availablePresets: readonly PromptPreset[] =
    config.mode === "lite" ? litePresets : presets;
  useEffect(
    () => () => {
      job.current?.abort();
      gpu.current?.dispose?.();
      stopSpeech();
    },
    [],
  );
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(""), 1500);
    return () => clearTimeout(id);
  }, [toast]);
  useEffect(() => {
    let releaseTimer: ReturnType<typeof setTimeout> | undefined;
    const pause = () => {
      clearTimeout(releaseTimer);
      if (document.hidden) {
        stopSpeech();
        releaseTimer = setTimeout(() => {
          job.current?.abort(
            new Error(
              "Analysis paused while Safari was in the background. Take another capture when ready.",
            ),
          );
          gpu.current?.dispose?.();
          gpu.current = null;
        }, 30_000);
      }
    };
    document.addEventListener("visibilitychange", pause);
    return () => {
      clearTimeout(releaseTimer);
      document.removeEventListener("visibilitychange", pause);
    };
  }, []);
  function configure(next: Config) {
    if (next.mode !== config.mode) {
      job.current?.abort();
      gpu.current?.dispose?.();
      gpu.current = null;
      setProgress(null);
      setPreset("Identify");
      setResult(null);
    }
    setConfig(next);
    try {
      localStorage.setItem("reticle-settings", JSON.stringify(next));
    } catch {
      /* Private browsing. */
    }
  }
  async function analyze(image: string, selected: PromptPreset) {
    if (job.current) return;
    stopSpeech();
    setResult(null);
    setError("");
    setBusy(true);
    const request = new AbortController();
    job.current = request;
    const timeout = setTimeout(
      () =>
        request.abort(
          new Error(
            "Analysis timed out. Keep RETICLE open and check your connection before retrying.",
          ),
        ),
      config.mode === "webgpu" ? 600_000 : 180_000,
    );
    const start = performance.now();
    try {
      if (config.mode === "webgpu") {
        try {
          sessionStorage.setItem(pendingAnalysis, "1");
        } catch {
          /* Storage is optional. */
        }
        camera.video.current?.pause();
        // Let React release the hand tracker before WebGPU reserves model memory.
        await new Promise<void>((resolve) => setTimeout(resolve, 100));
        request.signal.throwIfAborted();
      }
      if (config.mode === "webgpu" && !gpu.current) {
        await checkGPU();
        request.signal.throwIfAborted();
        setProgress(0);
        gpu.current = webgpu(setProgress, setStage);
      }
      const provider =
        config.mode === "webgpu"
          ? gpu.current!
          : config.mode === "lite"
            ? lite(setStage)
            : ollama(config.base, config.model);
      const data = await provider.analyze(image, selected, request.signal);
      if (!request.signal.aborted)
        setResult({
          data,
          image,
          ms: Math.round(performance.now() - start),
          preset: selected,
        });
    } catch (e) {
      if (!request.signal.aborted || request.signal.reason instanceof Error)
        setError(String(request.signal.reason ?? e));
    } finally {
      if (config.mode === "webgpu") {
        try {
          sessionStorage.removeItem(pendingAnalysis);
        } catch {
          /* Storage is optional. */
        }
        if (!document.hidden) void camera.video.current?.play().catch(() => {});
      }
      clearTimeout(timeout);
      job.current = null;
      setBusy(false);
      setLocked(null);
      setProgress(null);
      setStage("");
    }
  }
  function shoot(r?: CropRegion) {
    const video = camera.video.current;
    if (!video || job.current || settings || result) return;
    try {
      const area =
        r ??
        region(
          video.videoWidth,
          video.videoHeight,
          config.fraction,
          undefined,
          undefined,
          { width: video.clientWidth, height: video.clientHeight, zoom },
        );
      const image = crop(video, area);
      setLocked(area);
      tick(true);
      void analyze(image, preset);
    } catch (e) {
      setError(String(e));
    }
  }
  function dismiss() {
    setResult(null);
    stopSpeech();
    loop.cooldown();
  }
  const loop = useReticleLoop({
    video: camera.video,
    canvas,
    active: camera.ready && !(busy && config.mode === "webgpu"),
    lowMemory: config.mode !== "lan",
    front: camera.front,
    zoom,
    setZoom,
    focusStatus: setFocusStatus,
    focusHint: setFocusHint,
    phase: busy || settings ? "busy" : result ? "result" : "aim",
    fraction: config.fraction,
    enter: config.enter,
    release: config.release,
    debug: config.debug,
    locked,
    capture: shoot,
    dismiss,
    cycle: () => {
      const next =
        availablePresets[
          (availablePresets.indexOf(preset) + 1) % availablePresets.length
        ];
      setPreset(next);
      setToast(next);
      tick();
    },
    fps: setFps,
    error: setTrackerError,
  });
  function launch(front = false) {
    unlockSound();
    setZoom(1);
    setStarting(true);
    setTrackerError("");
    void (async () => {
      setError("");
      if (config.mode === "webgpu") await checkGPU();
      await camera.start(front);
    })()
      .catch((e) => setError(String(e)))
      .finally(() => setStarting(false));
  }
  return (
    <main className="viewfinder">
      <CameraView video={camera.video} front={camera.front} zoom={zoom} />
      <HudCanvas canvas={canvas} />
      {!camera.ready && (
        <OnboardingOverlay
          launch={() => launch()}
          error={camera.error || error}
          starting={starting}
          onDevice={config.mode === "webgpu"}
          lightweight={config.mode === "lite"}
        />
      )}
      <TopStatusBar
        label={
          config.mode === "lan"
            ? "LAN · " + config.model
            : config.mode === "lite"
              ? "ON DEVICE"
              : "WEBGPU · FastVLM"
        }
        fps={fps}
        ready={camera.ready}
        flip={() => {
          if (!job.current) launch(!camera.front);
        }}
        settings={() => setSettings(true)}
        progress={progress}
      />
      {camera.ready && (
        <div className="feedback" aria-live="polite">
          {busy && (
            <div className="glass notice">
              {progress !== null && progress < 100
                ? stage || "Checking saved model files"
                : stage || "Analyzing crop"}{" "}
              <button onClick={() => job.current?.abort()}>Cancel</button>
            </div>
          )}
          {(error || trackerError) && (
            <div className="glass notice" role="alert">
              {error || trackerError}
              {error && config.mode === "webgpu" && (
                <button onClick={() => configure({ ...config, mode: "lite" })}>
                  Use lightweight mode
                </button>
              )}
              <button
                onClick={() => {
                  setError("");
                  setTrackerError("");
                }}
              >
                Dismiss
              </button>
            </div>
          )}
          {toast && <div className="glass notice">{toast}</div>}
          {!busy &&
            !result &&
            !error &&
            !trackerError &&
            !toast &&
            focusHint && <div className="glass notice">{focusHint}</div>}
        </div>
      )}
      {camera.ready && !result && (
        <ModePillBar
          preset={preset}
          set={setPreset}
          shoot={() => shoot(loop.target.current ?? undefined)}
          disabled={busy}
          presets={availablePresets}
          zoom={zoom}
          setZoom={setZoom}
        />
      )}
      {result && (
        <ResultSheet
          result={result.data}
          image={result.image}
          preset={result.preset}
          presets={availablePresets}
          ms={result.ms}
          close={dismiss}
          rerun={(p) => {
            setPreset(p);
            void analyze(result.image, p);
          }}
        />
      )}
      {settings && (
        <SettingsDrawer
          config={config}
          onDeviceOnly={publicBuild}
          mobileApple={mobileApple}
          focusStatus={camera.ready ? focusStatus : undefined}
          update={configure}
          close={() => {
            setSettings(false);
            loop.cooldown();
          }}
        />
      )}
    </main>
  );
}
