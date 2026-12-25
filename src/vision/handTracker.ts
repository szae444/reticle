import { FilesetResolver, HandLandmarker } from "@mediapipe/tasks-vision";
export async function createTracker() {
  const base = import.meta.env.BASE_URL;
  const files = await FilesetResolver.forVisionTasks(base + "vision-wasm");
  const options = { runningMode: "VIDEO" as const, numHands: 1 };
  try {
    return await HandLandmarker.createFromOptions(files, {
      ...options,
      baseOptions: {
        modelAssetPath: base + "hand_landmarker.task",
        delegate: "GPU",
      },
    });
  } catch {
    return await HandLandmarker.createFromOptions(files, {
      ...options,
      baseOptions: {
        modelAssetPath: base + "hand_landmarker.task",
        delegate: "CPU",
      },
    });
  }
}
