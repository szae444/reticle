import {
  AutoProcessor,
  AutoModelForImageTextToText,
  RawImage,
  Tensor,
  env,
} from "@huggingface/transformers";
env.useBrowserCache = true;
env.allowLocalModels = false;
const id = "onnx-community/FastVLM-0.5B-ONNX";
let engine:
  | Promise<
      Awaited<ReturnType<typeof AutoModelForImageTextToText.from_pretrained>>
    >
  | undefined;
let processor:
  Awaited<ReturnType<typeof AutoProcessor.from_pretrained>> | undefined;
const files = new Map<string, { loaded: number; total: number }>();
self.onmessage = async ({ data }) => {
  try {
    processor ??= await AutoProcessor.from_pretrained(id);
    engine ??= AutoModelForImageTextToText.from_pretrained(id, {
      device: "webgpu",
      dtype: {
        embed_tokens: "fp16",
        vision_encoder: "q4",
        decoder_model_merged: "q4",
      },
      progress_callback: (event) => {
        if (event.status !== "progress") return;
        files.set(event.file, { loaded: event.loaded, total: event.total });
        const all = [...files.values()];
        const total = all.reduce((n, f) => n + f.total, 0);
        if (total)
          self.postMessage({
            progress: Math.min(
              99,
              Math.round((100 * all.reduce((n, f) => n + f.loaded, 0)) / total),
            ),
          });
      },
    });
    const model = await engine;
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
    const output = await model.generate({
      ...inputs,
      max_new_tokens: 256,
      do_sample: false,
    });
    if (!(output instanceof Tensor))
      throw new Error("Unexpected model output.");
    const [text] = processor.batch_decode(
      output.slice(null, [inputs.input_ids.dims.at(-1), null]),
      { skip_special_tokens: true },
    );
    self.postMessage({ text });
  } catch (error) {
    self.postMessage({ error: String(error) });
  }
};
