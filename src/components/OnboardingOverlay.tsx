import { Camera, Hand, Pointer, ScanLine } from "lucide-react";

type Props = {
  launch: () => void;
  error: string;
  starting: boolean;
  onDevice: boolean;
  lightweight: boolean;
};

export function OnboardingOverlay({
  launch,
  error,
  starting,
  onDevice,
  lightweight,
}: Props) {
  return (
    <section className="onboard">
      <div className="intro">
        <div className="optical-mark" aria-hidden="true">
          <ScanLine strokeWidth={1} />
          <i />
        </div>
        <h1>Point &amp; ask.</h1>
        <p>
          {lightweight
            ? "Identify common objects and read printed English through your camera."
            : "Identify objects, read labels, and translate text through your camera."}
        </p>
        <div className="legend">
          <div>
            <Pointer />
            <strong>Pinch</strong>
            <small>Capture</small>
          </div>
          <div>
            <Hand />
            <strong>Open palm</strong>
            <small>Dismiss</small>
          </div>
          <div>
            <span aria-hidden="true">✌</span>
            <strong>Peace sign</strong>
            <small>Switch mode</small>
          </div>
        </div>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <button className="primary" disabled={starting} onClick={launch}>
          <Camera size={18} />
          {starting ? "Opening camera…" : "Launch Viewfinder"}
        </button>
        <small className="privacy">
          {lightweight
            ? "Images stay on this device."
            : onDevice
              ? "Images stay on this device. First analysis downloads the model. On iPhone, use Safari on iOS 26 or later."
              : "LAN mode sends only the selected crop to your computer."}
        </small>
      </div>
    </section>
  );
}
