import { ScanLine } from "lucide-react";
import type { PromptPreset } from "../types/ai";
export function ModePillBar({
  preset,
  set,
  shoot,
  disabled,
  presets,
}: {
  preset: PromptPreset;
  set: (p: PromptPreset) => void;
  shoot: () => void;
  disabled: boolean;
  presets: readonly PromptPreset[];
}) {
  return (
    <div className="controls">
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
