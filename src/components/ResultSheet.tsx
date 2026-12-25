import { Volume2, X } from "lucide-react";
import { useState } from "react";
import type { AnalysisResult, PromptPreset } from "../types/ai";
import { speak } from "../utils/speech";
export function ResultSheet({
  result,
  image,
  ms,
  close,
  rerun,
  preset,
  presets,
}: {
  result: AnalysisResult;
  image: string;
  ms: number;
  close: () => void;
  rerun: (p: PromptPreset) => void;
  preset: PromptPreset;
  presets: readonly PromptPreset[];
}) {
  const [voice, setVoice] = useState("");
  return (
    <section className="glass sheet" aria-label="Analysis result">
      <header>
        <img src={image} alt="Captured region" />
        <div>
          <small>
            {result.category} · {ms}ms · {result.confidence} confidence
          </small>
          <h2>{result.title}</h2>
        </div>
        <button className="icon" onClick={close} aria-label="Dismiss result">
          <X />
        </button>
      </header>
      <p>{result.summary}</p>
      <ul>
        {result.details.map((item, i) => (
          <li key={i}>{item}</li>
        ))}
      </ul>
      <footer>
        <button
          onClick={() =>
            setVoice(
              speak(result.summary) ? "" : "No local English voice available.",
            )
          }
        >
          <Volume2 size={16} /> Listen
        </button>
        <label>
          Re-run preset{" "}
          <select
            value=""
            onChange={(e) => rerun(e.target.value as PromptPreset)}
          >
            <option value="" disabled>
              {preset}
            </option>
            {presets.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </label>
      </footer>
      {voice && <p role="status">{voice}</p>}
    </section>
  );
}
