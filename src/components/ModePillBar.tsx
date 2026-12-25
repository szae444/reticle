import { ScanLine } from "lucide-react";
import type { PromptPreset } from "../types/ai";
export function ModePillBar({
  preset,
  set,
  shoot,
  disabled,
  presets,
  zoom,
  setZoom,
}: {
  preset: PromptPreset;
  set: (p: PromptPreset) => void;
  shoot: () => void;
  disabled: boolean;
  presets: readonly PromptPreset[];
  zoom: number;
  setZoom: (value: number) => void;
}) {
  return (
    <div className="controls">
      <div className="glass zoom-controls" aria-label="Zoom">
        <button
          disabled={disabled || zoom <= 1}
          onClick={() => setZoom(Math.max(1, zoom - 0.5))}
          aria-label="Zoom out"
        >
          −
        </button>
        <button
          disabled={disabled}
          onClick={() => setZoom(1)}
          aria-label="Reset zoom"
        >
          {zoom.toFixed(1)}×
        </button>
        <button
          disabled={disabled || zoom >= 3}
          onClick={() => setZoom(Math.min(3, zoom + 0.5))}
          aria-label="Zoom in"
        >
          +
        </button>
      </div>
      <button
        className="shutter"
        onClick={shoot}
        disabled={disabled}
        aria-label="Capture region"
      >
        <ScanLine />
      </button>
      <div
        className="glass modes"
        style={{ gridTemplateColumns: `repeat(${presets.length}, 1fr)` }}
      >
        {presets.map((p) => (
          <button key={p} aria-pressed={preset === p} onClick={() => set(p)}>
            {p}
          </button>
        ))}
      </div>
    </div>
  );
}
