import { SwitchCamera, Settings2 } from "lucide-react";
export function TopStatusBar({
  label,
  fps,
  ready,
  flip,
  settings,
  progress,
}: {
  label: string;
  fps: number;
  ready: boolean;
  flip: () => void;
  settings: () => void;
  progress: number | null;
}) {
  return (
    <header className="top">
      <div className="glass status">
        <b>
          <span className={ready ? "dot live" : "dot"} /> RETICLE
        </b>
        <small>
          {label} · {fps} FPS
        </small>
        {progress !== null && progress < 100 && (
          <progress aria-label="Model download" max={100} value={progress} />
        )}
      </div>
      <button
        className="glass icon"
        onClick={flip}
        disabled={!ready}
        aria-label="Flip camera"
      >
        <SwitchCamera />
      </button>
      <button className="glass icon" onClick={settings} aria-label="Settings">
        <Settings2 />
      </button>
    </header>
  );
}
