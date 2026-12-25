import {
  AutoProcessor,
  AutoModelForImageTextToText,
  RawImage,
  Tensor,
  env,
} from "@huggingface/transformers";
env.useBrowserCache = true;
env.allowLocalModels = false;
if (env.backends.onnx.wasm) env.backends.onnx.wasm.numThreads = 1;
const id = "onnx-community/FastVLM-0.5B-ONNX";
type Adapter = { features: ReadonlySet<string> };
type WorkerGPU = { requestAdapter(): Promise<Adapter | null> };

async function prepareWeights() {
  const gpu = (navigator as Navigator & { gpu?: WorkerGPU }).gpu;
  const adapter = await gpu?.requestAdapter();
  if (!adapter)
    throw new Error("WebGPU is unavailable inside the model worker.");
  const compact = adapter.features.has("shader-f16");
  if (!compact && /iPhone|iPad|iPod/.test(navigator.userAgent)) {
    throw new Error(
      "This device does not expose the half-precision WebGPU support needed for the smaller FastVLM build.",
    );
  }
  const quantization = compact ? "q4f16" : "q4";
  const dtype = {
    embed_tokens: "fp16",
    vision_encoder: quantization,
    decoder_model_merged: quantization,
  } as const;
  const cache = await caches.open("transformers-cache");
  const files = Object.entries(dtype).map(
    ([name, precision]) =>
      new URL(
        id + "/resolve/main/onnx/" + name + "_" + precision + ".onnx",
        env.remoteHost,
      ).href,
  );
  for (const [index, url] of files.entries()) {
    if (await cache.match(url)) continue;
    self.postMessage({
      stage: `Saving model files · ${index + 1}/${files.length}`,
    });
    const response = await fetch(url, { cache: "no-store" });
    if (!response.ok)
      throw new Error("Model download failed (HTTP " + response.status + ").");
    // Hand the response stream directly to storage before constructing any ONNX session.
    try {
      await cache.put(url, response);
    } catch {
      throw new Error(
        "Safari could not save the model files. Free up storage and reopen RETICLE in a regular Safari tab.",
      );
    }
  }
  return dtype;
}
let engine:
  | Promise<
      Awaited<ReturnType<typeof AutoModelForImageTextToText.from_pretrained>>
    >
  | undefined;
let processor:
  Awaited<ReturnType<typeof AutoProcessor.from_pretrained>> | undefined;
self.onmessage = async ({ data }) => {
  try {
    if (!engine) {
      const dtype = await prepareWeights();
      self.postMessage({ stage: "Starting FastVLM from saved files" });
      processor = await AutoProcessor.from_pretrained(id);
      engine = AutoModelForImageTextToText.from_pretrained(id, {
        device: "webgpu",
        dtype,
        session_options: {
          graphOptimizationLevel: "disabled",
          enableCpuMemArena: false,
          enableMemPattern: false,
        },
      });
    }
    const model = await engine;
    if (!processor) throw new Error("The image processor did not initialize.");
    self.postMessage({ progress: 100 });
    const prompt = processor.apply_chat_template(
      [{ role: "user", content: "<image>" + data.prompt }],
      { add_generation_prompt: true },
    );
    const image = await RawImage.fromBlob(
      await (await fetch(data.image)).blob(),
    );
    const inputs = await processor(image, prompt, {
      add_special_tokens: false,
    });
    let output: Tensor | undefined;
    let generated: Tensor | undefined;
    try {
      const result = await model.generate({
        ...inputs,
        max_new_tokens: 192,
        do_sample: false,
      });
      if (!(result instanceof Tensor))
        throw new Error("Unexpected model output.");
      output = result;
      generated = output.slice(null, [inputs.input_ids.dims.at(-1), null]);
      const [text] = processor.batch_decode(generated, {
        skip_special_tokens: true,
      });
      self.postMessage({ text });
    } finally {
      generated?.dispose();
      output?.dispose();
      for (const input of Object.values(inputs)) {
        if (input instanceof Tensor) input.dispose();
      }
    }
  } catch (error) {
    self.postMessage({ error: String(error) });
  }
};
