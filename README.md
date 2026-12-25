# RETICLE

An HTTPS camera viewfinder for iPhone. Hand detection runs in the browser. A deliberate pinch or the shutter sends a single JPEG crop to the selected local inference engine.

## Public app

Open [RETICLE](https://szae444.github.io/reticle/) in Safari or another modern browser with camera access. The public build defaults to compact, CPU-based recognition for common objects and printed English. Both run on the device. Settings also offers FastVLM on WebGPU-capable browsers for explanations, translation, and inspection. FastVLM on iPhone is experimental because Safari can terminate a tab under memory pressure. Reloading the public app restores lightweight mode. Browser storage can be cleared by the operating system.

Hold your index, middle, and ring fingers up with your pinky curled, then slide your hand up to zoom in or down to zoom out. Release the pose to keep the selected zoom. The on-screen minus, plus, and reset controls cover the same 1×–3× range.

The public model assets come from [TensorFlow.js MobileNet](https://github.com/tensorflow/tfjs-models/tree/master/mobilenet) and [Tesseract.js English data](https://github.com/naptha/tessdata). The app hosts the assets alongside the interface and never sends camera images to those projects.

GitHub Actions builds and publishes the static app from `main`. Run `npm run build -- --mode pages` to reproduce that build. The regular local build supports both Ollama and FastVLM.

The viewfinder uses [Inter](https://github.com/rsms/inter) for readable controls and results, [JetBrains Mono](https://github.com/JetBrains/JetBrainsMono) for telemetry, and [Lucide](https://github.com/lucide-icons/lucide) for control icons. Fonts are bundled via Fontsource.

## Windows setup

From PowerShell:

```powershell
cd C:\Users\Sebastian\reticle
npm install
ollama pull gemma4:e4b
ollama list
Invoke-RestMethod http://127.0.0.1:11434/api/tags
npm run dev
```

Start the Ollama Windows app or run `ollama serve` in a separate terminal if the tags request fails. If your GPU needs a smaller model, try `ollama pull moondream` and select it in Settings. Another option is `ollama pull qwen3-vl:8b`. Actual fit depends on model quantization, available VRAM and context.

The HTTPS proxy forwards the chat and model-list routes to Ollama on loopback. Keep it bound to loopback. Direct LAN access would require changing `OLLAMA_HOST` to `0.0.0.0:11434` and providing trusted HTTPS plus suitable CORS configuration. The default setup needs none of those changes. Run the development server on a trusted private network. Any device that can reach its proxy can request inference.

## iPhone test

1. Put the PC and iPhone on the same Wi-Fi. Find the PC's Wi-Fi IPv4 address with `ipconfig`.
2. Open `https://<PC-LOCAL-IP>:5173` in Safari. The development certificate is self-signed. If Safari will not grant camera access after accepting it, use a trusted certificate for the LAN IP, or install and explicitly trust your own local CA on the test phone. If the address is unreachable, check Windows Firewall for the private-network port and Wi-Fi client isolation.
3. Tap **Launch Viewfinder** and grant Camera access. Aim at a printed label. Hold a pinch for 300 ms, then release. Compare the result thumbnail with the outlined crop. Check the manual shutter and front camera too.
4. Hold an open palm for 500 ms to dismiss. Hold a peace sign for 500 ms to switch presets. Test with different hand distances. Background Safari and return to confirm the loop resumes.
5. In Settings, test the connection and select an installed vision model. For WebGPU, select **On-device FastVLM** where available and allow the initial download to finish. Afterward, test again disconnected from the internet. iOS can evict cached assets and may stop workers under memory pressure, so use LAN mode if loading fails.

Run `npm run build` for type checking and a production bundle. Use `npm run preview -- --port 5173` after stopping the dev server to test the installable build and service worker on the same origin. Add it to the Home Screen using Safari's Share menu. Use trusted HTTPS and a restricted reverse proxy when hosting outside development. The Vite development certificate is for local testing.

Ollama enforces the JSON schema at generation time. FastVLM uses deterministic decoding, validates its output with the same schema, and shows raw text if parsing fails. Browser JavaScript cannot reliably read total iPhone RAM or thermal state. RETICLE uses one compact browser model, one request at a time, bounded output, worker termination on backgrounding or switching engines, and reduced tracking frequency while results are open.
