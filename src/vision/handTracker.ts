import { FilesetResolver, HandLandmarker } from "@mediapipe/tasks-vision";
export async function createTracker(lowMemory = false) {
  const base = import.meta.env.BASE_URL;
  const files = await FilesetResolver.forVisionTasks(base + "vision-wasm");
  const options = { runningMode: "VIDEO" as const, numHands: 1 };
  try {
    return await HandLandmarker.createFromOptions(files, {
      ...options,
      baseOptions: {
        modelAssetPath: base + "hand_landmarker.task",
        delegate: lowMemory ? "CPU" : "GPU",
      },
    });
  } catch (error) {
    if (lowMemory) throw error;
    return await HandLandmarker.createFromOptions(files, {
      ...options,
      baseOptions: {
        modelAssetPath: base + "hand_landmarker.task",
        delegate: "CPU",
      },
    });
  }
}
