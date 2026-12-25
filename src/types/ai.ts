import { z } from "zod";
export type VLMMode = "lan" | "webgpu" | "lite";
export const presets = ["Identify", "Explain", "Translate", "Inspect"] as const;
export const litePresets = ["Identify", "Read text"] as const;
export type PromptPreset =
  (typeof presets)[number] | (typeof litePresets)[number];
export const AnalysisResultSchema = z.object({
  title: z.string().trim().min(1).describe("Short name of the object or text"),
  category: z.string().trim().min(1).describe("Uppercase category"),
  summary: z
    .string()
    .trim()
    .min(1)
    .describe("Concise explanation or translation"),
  details: z.array(z.string()).max(3),
  confidence: z.enum(["high", "medium", "low"]),
});
export type AnalysisResult = z.infer<typeof AnalysisResultSchema>;
export interface VLMProvider {
  analyze(
    image: string,
    preset: PromptPreset,
    signal: AbortSignal,
  ): Promise<AnalysisResult>;
  dispose?(): void;
}
