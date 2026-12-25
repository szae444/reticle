import { ScanLine } from "lucide-react";
import { presets, type PromptPreset } from "../types/ai";
export function ModePillBar({
  preset,
  set,
  shoot,
  disabled,
}: {
  preset: PromptPreset;
  set: (p: PromptPreset) => void;
  shoot: () => void;
  disabled: boolean;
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
      <div className="glass modes">
        {presets.map((p) => (
          <button key={p} aria-pressed={preset === p} onClick={() => set(p)}>
            {p}
          </button>
        ))}
      </div>
    </div>
  );
}
