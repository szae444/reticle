# Native RETICLE focus prototype

This build tests the rear camera, fingertip-directed lens focus, and tap-to-focus. The shutter runs Apple Vision text recognition locally. Pinch capture, gesture zoom, and FastVLM remain planned milestones.

## Install from Windows

1. Open the successful **Build RETICLE for iPhone** GitHub Actions run. Download the **RETICLE-iPhone-unsigned** artifact and extract **RETICLE.ipa**. The package is built for a physical iPhone and must be signed by AltStore before it can run.
2. Follow the [AltStore Windows guide](https://faq.altstore.io/altstore-classic/how-to-install-altstore-windows). Start AltServer, connect and unlock the iPhone over USB, and approve Trust This Computer. Open iTunes, sign in and enable Wi-Fi sync for the device.
3. In the AltServer tray menu, choose **Install AltStore** and select the iPhone. Enter your Apple Account credentials directly in AltServer. On the iPhone, trust your developer profile and enable Developer Mode if prompted.
4. Transfer the IPA to Files using iCloud Drive or another file transfer method. With AltServer running and the iPhone connected, open **AltStore → My Apps → +** and select the IPA. Refresh the app before its free signing expires.

## Focus test on iPhone 14 Pro

Open RETICLE, grant Camera access, and place a printed label in front of a distant background. Tap each target in turn, then try pointing and holding the yellow reticle steady on each one. Verify the actual preview sharpness changes. **Focus requested** means the hardware accepted a request, and lens sharpness still needs visual verification. Aim the reticle at the printed label and tap the text button to read it. Test backgrounding and reopening, then try Airplane Mode once the app is installed.
