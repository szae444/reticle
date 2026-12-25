import type { AnalysisResult, VLMProvider } from "../types/ai";

const base = import.meta.env.BASE_URL;

export async function identify(
  image: string,
  signal: AbortSignal,
): Promise<AnalysisResult> {
  const source = new Image();
  source.src = image;
  await source.decode();
  signal.throwIfAborted();
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 224;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Image decoding is unavailable.");
  ctx.drawImage(source, 0, 0, 224, 224);
  const pixels = ctx.getImageData(0, 0, 224, 224);
  const worker = new Worker(new URL("./lite.worker.ts", import.meta.url), {
    type: "module",
  });
  try {
    return await new Promise((resolve, reject) => {
      const abort = () => reject(signal.reason);
      if (signal.aborted) return abort();
      signal.addEventListener("abort", abort, { once: true });
      const finish = () => signal.removeEventListener("abort", abort);
      worker.onerror = () => {
        finish();
        reject(new Error("Object recognition stopped. Try another capture."));
      };
      worker.onmessage = ({ data }) => {
        finish();
        if (data.error) reject(new Error(data.error));
        else resolve(data);
      };
      worker.postMessage(
        {
          pixels,
          model: new URL(base + "models/mobilenet/model.json", location.origin)
            .href,
        },
        [pixels.data.buffer],
      );
    });
  } finally {
    worker.terminate();
  }
}

export function lite(stage: (message: string) => void): VLMProvider {
  return {
    async analyze(image, preset, signal) {
      signal.throwIfAborted();
      if (preset !== "Read text") {
        stage("Identifying object");
        return identify(image, signal);
      }
      stage("Preparing text reader");
      const [
        { createWorker, PSM },
        { default: workerPath },
        { default: corePath },
      ] = await Promise.all([
        import("tesseract.js"),
        import("tesseract.js/dist/worker.min.js?url"),
        import("tesseract.js-core/tesseract-core-lstm.wasm.js?url"),
      ]);
      signal.throwIfAborted();
      const worker = await createWorker("eng", 1, {
        workerPath,
        corePath,
        langPath: new URL(base + "models/ocr/", location.origin).href,
        workerBlobURL: false,
        logger: (event) => {
          if (!signal.aborted && event.status === "recognizing text")
            stage("Reading text");
        },
      });
      let cancel: (() => void) | undefined;
      try {
        signal.throwIfAborted();
        const { data } = await Promise.race([
          (async () => {
            await worker.setParameters({
              tessedit_pageseg_mode: PSM.SPARSE_TEXT,
            });
            return worker.recognize(image);
          })(),
          new Promise<never>((_, reject) => {
            cancel = () => reject(signal.reason);
            signal.addEventListener("abort", cancel, { once: true });
          }),
        ]);
        signal.throwIfAborted();
        const text = data.text.trim();
        return {
          title: text ? "Text found" : "No clear text",
          category: "TEXT",
          summary:
            text ||
            "Move closer and center the text in the box, then try again.",
          details: [],
          confidence:
            text && data.confidence >= 80
              ? "high"
              : text && data.confidence >= 50
                ? "medium"
                : "low",
        };
      } finally {
        if (cancel) signal.removeEventListener("abort", cancel);
        await worker.terminate();
      }
    },
  };
}
