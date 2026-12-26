# RETICLE for iPhone

## First release

Build a native SwiftUI app. Use the iPhone 14 Pro as the first physical test device. Keep the existing PWA available independently. The first test build proves fingertip-directed optical focus before introducing a large model.

## Interface

- Start in the rear-camera viewfinder after a short explanation and the system camera permission prompt. Provide a Settings link if access is denied.
- Let the live image fill the screen. Keep controls inside the safe areas and use system typography, SF Symbols, and at least 44 × 44 pt touch targets. Use contrast-protecting surfaces over the feed and reserve color for real state changes.
- Keep the reticle and crop outline as the main visual elements. Show aiming, focus in progress, and capture with distinct shapes and accessible labels. Keep the shutter usable if focus never settles.
- Offer tap-to-focus, a visible shutter, zoom buttons, and a dismiss button alongside gestures. Respect Reduce Motion and Dynamic Type in the result sheet. Label controls for VoiceOver and announce results without flooding it with tracking updates.
- Keep images in memory by default. Defer microphone and Photos permissions unless a feature actually needs them.

## Camera and analysis

1. Use AVFoundation for capture and preview. Keep session configuration off the main thread. Feed only the latest video frame to Vision hand-pose tracking and discard queued frames when the device falls behind.
2. Map Vision landmarks into preview coordinates with the current frame orientation, aspect fill, and mirroring. Convert the chosen target with the preview layer's camera coordinate conversion. Use the same mapped region to crop the source frame.
3. Start with the rear wide camera for predictable focus behavior. On a steady target, check the selected lens's focus capabilities, set its focus point, and request autofocus. Limit repeat requests and handle unsupported lenses and session interruptions. Verify optical focus on the phone using a nearby label and a distant object.
4. Restore pinch capture, gesture zoom, and manual controls. Add local Apple Vision OCR and common-object recognition. A completed capture should produce a result in Airplane Mode once needed assets are installed.
5. Integrate Apple's native FastVLM 0.5B sample as a separate engine after the focus build passes. Run one cropped-image request at a time with bounded output. Measure cold start, warm inference, repeated captures, and memory behavior on the 14 Pro. Keep the compact recognition engine available if FastVLM fails the device test. Review model and asset terms before bundling or distributing weights.

## Reference projects

- [Apple HIG](https://developer.apple.com/design/human-interface-guidelines/) and [Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility) for interaction, layout, and accessibility.
- [Apple AVCam](https://developer.apple.com/documentation/avfoundation/avcam-building-a-camera-app) for camera session and preview architecture. Build original RETICLE viewfinder controls in SwiftUI.
- [Apple FastVLM](https://github.com/apple-aiml-research/ml-fastvlm/tree/main/app) and [MLX Swift LM](https://github.com/apple/mlx-swift-lm) for native inference. Pin dependencies after finding a working combination. The camera milestone needs no third-party UI or inference packages.

## Install on the test iPhone

- With access to a Mac, install the first build directly from Xcode using the owner's Apple Account and Personal Team. This does not require paid membership for personal testing, but free provisioning expires and needs renewal.
- From Windows, use a macOS GitHub Actions runner to compile and run automated checks. A build passing CI is not installable without signing. To deliver remotely via TestFlight, use an Apple Developer Program team and signed App Store Connect upload. Once distributed, the app's operation does not depend on the Windows PC.
- Before calling the beta ready, run on the actual 14 Pro: test permission denial and recovery, focus at near and far distances, repeated pinches, aligned crops after zoom, VoiceOver and large text, background/resume, and local inference without a network. Record first and repeated FastVLM latency and any memory termination.

## References for distribution

- [Apple Developer account and Personal Team](https://developer.apple.com/help/account/basics/about-your-developer-account/)
- [GitHub-hosted macOS runners](https://docs.github.com/en/actions/concepts/runners/github-hosted-runners)
- [TestFlight internal testers](https://developer.apple.com/help/app-store-connect/test-a-beta-version/add-internal-testers)
