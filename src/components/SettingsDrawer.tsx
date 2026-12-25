import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { models } from "../ai/ollamaProvider";
import { supportsGPU } from "../ai/webgpuProvider";
import type { VLMMode } from "../types/ai";
export type Config = {
  mode: VLMMode;
  base: string;
  model: string;
  fraction: number;
  enter: number;
  release: number;
  debug: boolean;
};
export const defaults: Config = {
  mode: "lan",
  base: "/ollama",
  model: "gemma4:e4b",
  fraction: 0.35,
  enter: 0.35,
  release: 0.48,
  debug: false,
};
export function SettingsDrawer({
  config,
  update,
  close,
  onDeviceOnly,
  mobileApple,
  focusStatus,
}: {
  config: Config;
  update: (c: Config) => void;
  close: () => void;
  onDeviceOnly: boolean;
  mobileApple: boolean;
  focusStatus?: "target" | "auto";
}) {
  const [list, setList] = useState<string[]>([]),
    [status, setStatus] = useState(""),
    [testing, setTesting] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  const set = <K extends keyof Config>(key: K, value: Config[K]) =>
    update({ ...config, [key]: value });
  async function test() {
    setTesting(true);
    setStatus("Connecting…");
    try {
      const found = await models(config.base);
      setList(found);
      setStatus(
        found.length
          ? found.length + " installed models"
          : "No models installed. Pull a vision model on the PC.",
      );
    } catch (e) {
      setStatus(String(e));
    } finally {
      setTesting(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      className="glass sheet settings"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <header>
        <h2>Settings</h2>
        <button className="icon" aria-label="Close settings" onClick={close}>
          <X />
        </button>
      </header>
      <label>
        Inference engine
        <select
          value={config.mode}
          onChange={(e) => set("mode", e.target.value as VLMMode)}
        >
          <option value="lite">On-device object and text recognition</option>
          {!onDeviceOnly && <option value="lan">LAN Ollama</option>}
          <option value="webgpu" disabled={!supportsGPU()}>
            {mobileApple
              ? "FastVLM (experimental on iPhone)"
              : "On-device FastVLM"}
          </option>
        </select>
      </label>
      {config.mode === "lan" ? (
        <>
          <label>
            Ollama endpoint
            <input
              value={config.base}
              onChange={(e) => set("base", e.target.value)}
            />
          </label>
          <label>
            Vision model
            <input
              list="models"
              value={config.model}
              onChange={(e) => set("model", e.target.value)}
            />
            <datalist id="models">
              {list.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
          </label>
          <button disabled={testing} onClick={() => void test()}>
            Test Connection &amp; Refresh Models
          </button>
          <p role="status">{status}</p>
        </>
      ) : config.mode === "webgpu" ? (
        <p>
          {mobileApple
            ? "FastVLM can exceed Safari’s available memory and reload this tab. Reopening RETICLE returns to lightweight mode."
            : "FastVLM downloads its weights on first capture. Keep the tab open during setup."}
        </p>
      ) : (
        <p>
          Object recognition and printed English text reading use compact models
          on this device.
        </p>
      )}
      <label>
        Crop size · {Math.round(config.fraction * 100)}%
        <input
          type="range"
          min=".15"
          max=".8"
          step=".01"
          value={config.fraction}
          onChange={(e) => set("fraction", +e.target.value)}
        />
      </label>
      <label>
        Pinch threshold · {config.enter}
        <input
          type="range"
          min=".18"
          max={Math.min(0.44, config.release - 0.03)}
          step=".01"
          value={config.enter}
          onChange={(e) => set("enter", +e.target.value)}
        />
      </label>
      <label>
        Release threshold · {config.release}
        <input
          type="range"
          min={config.enter + 0.03}
          max=".7"
          step=".01"
          value={config.release}
          onChange={(e) => set("release", +e.target.value)}
        />
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={config.debug}
          onChange={(e) => set("debug", e.target.checked)}
        />{" "}
        Show hand skeleton
      </label>
      <p>
        To zoom, hold up your index, middle, and ring fingers with your pinky
        curled. Move your hand up to zoom in or down to zoom out. Lower your
        hand to keep that zoom.
      </p>
      {focusStatus && (
        <p>
          {focusStatus === "target"
            ? "Target focus follows the crop box when you hold it steady."
            : "The camera uses its own autofocus. This browser or camera does not expose focus at a specific point."}
        </p>
      )}
    </dialog>
  );
}
