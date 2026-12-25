import * as tf from "@tensorflow/tfjs";
import { IMAGENET_CLASSES } from "@tensorflow-models/mobilenet/dist/imagenet_classes.js";
import type { AnalysisResult } from "../types/ai";

self.onmessage = async ({ data }) => {
  try {
    await tf.setBackend("cpu");
    const model = await tf.loadLayersModel(data.model);
    const probabilities = tf.tidy(() => {
      const pixels = tf.browser.fromPixels(data.pixels);
      const input = pixels.toFloat().div(127.5).sub(1).expandDims(0);
      return Array.from((model.predict(input) as tf.Tensor).dataSync());
    });
    model.dispose();
    const [first, ...others] = probabilities
      .map((probability, index) => ({
        probability,
        className: IMAGENET_CLASSES[index] ?? "Unknown object",
      }))
      .sort((a, b) => b.probability - a.probability)
      .slice(0, 3);
    const label = first.className.split(",")[0];
    const result: AnalysisResult = {
      title: first.probability >= 0.26 ? label : "Object unclear",
      category: "OBJECT RECOGNITION",
      summary:
        first.probability >= 0.26
          ? "Closest match: " + label + "."
          : "Center one object in the box and try again.",
      details: others
        .filter((item) => item.probability >= 0.12)
        .map((item) => "Other match: " + item.className.split(",")[0]),
      confidence:
        first.probability >= 0.78
          ? "high"
          : first.probability >= 0.45
            ? "medium"
            : "low",
    };
    self.postMessage(result);
  } catch (error) {
    self.postMessage({ error: String(error) });
  }
};
