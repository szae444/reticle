import type { VLMProvider } from "../types/ai";
import { format, prompt, parse } from "./prompts";
async function request(base: string, path: string, init: RequestInit) {
  const url = new URL(
    base.replace(/\/$/, "") + "/api/" + path,
    location.origin,
  );
  if (url.protocol !== "https:" && url.origin !== location.origin)
    throw new Error("Use the same-origin /ollama proxy or an HTTPS endpoint.");
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch (error) {
    if (init.signal?.aborted) throw error;
    throw new Error(
      "Ollama is unreachable. Start Ollama on the PC and test the connection in Settings.",
    );
  }
  if (!response.ok)
    throw new Error(
      "Ollama returned HTTP " +
        response.status +
        ". Verify the server and selected vision model.",
    );
  return response.json();
}
export async function models(base: string) {
  const data = await request(base, "tags", {
    signal: AbortSignal.timeout(8000),
  });
  return (data.models as { name: string }[]).map((model) => model.name);
}
export function ollama(base: string, model: string): VLMProvider {
  return {
    async analyze(image, preset, signal) {
      const response = await request(base, "chat", {
        method: "POST",
        signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model,
          stream: false,
          format,
          options: { temperature: 0, num_ctx: 4096, num_predict: 384 },
          messages: [
            {
              role: "user",
              content: prompt(preset),
              images: [image.split(",")[1]],
            },
          ],
        }),
      });
      return parse(response.message?.content ?? "");
    },
  };
}
