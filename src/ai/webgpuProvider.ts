import type { VLMProvider } from "../types/ai";
import { parse, prompt } from "./prompts";
type GPUAccess = { requestAdapter: () => Promise<object | null> };
const getGPU = () => (navigator as Navigator & { gpu?: GPUAccess }).gpu;
export const supportsGPU = () =>
  Boolean(getGPU()) &&
  typeof OffscreenCanvas !== "undefined" &&
  typeof Worker !== "undefined";
export async function checkGPU() {
  if (!supportsGPU() || !(await getGPU()?.requestAdapter()))
    throw new Error(
      "On-device analysis needs a browser with an available WebGPU adapter. On iPhone, use Safari on iOS 26 or later.",
    );
}
export function webgpu(
  progress: (n: number) => void,
  stage: (message: string) => void,
): VLMProvider {
  let worker: Worker | undefined;
  const dispose = () => {
    worker?.terminate();
    worker = undefined;
  };
  return {
    dispose,
    analyze(image, preset, signal) {
      return new Promise((resolve, reject) => {
        if (signal.aborted) {
          reject(signal.reason);
          return;
        }
        if (!supportsGPU()) {
          reject(new Error("WebGPU is unavailable on this device."));
          return;
        }
        worker ??= new Worker(new URL("./vlm.worker.ts", import.meta.url), {
          type: "module",
        });
        const active = worker;
        const cleanup = () => {
          signal.removeEventListener("abort", abort);
          active.onmessage = null;
          active.onerror = null;
        };
        const fail = (message: string) => {
          cleanup();
          dispose();
          reject(new Error(message));
        };
        const abort = () => {
          cleanup();
          dispose();
          reject(signal.reason);
        };
        signal.addEventListener("abort", abort, { once: true });
        active.onerror = () =>
          fail(
            "The on-device model stopped. Close other tabs and try one more capture.",
          );
        active.onmessage = ({ data }) => {
          if (typeof data.stage === "string") {
            stage(data.stage);
            return;
          }
          if (typeof data.progress === "number") {
            progress(data.progress);
            return;
          }
          if (data.error) {
            fail(data.error);
            return;
          }
          cleanup();
          resolve(parse(data.text ?? ""));
        };
        active.postMessage({ image, prompt: prompt(preset) });
      });
    },
  };
}
