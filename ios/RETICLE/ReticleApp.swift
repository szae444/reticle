import AVFoundation
import SwiftUI
import UIKit
import Vision

@main
struct ReticleApp: App {
    var body: some Scene { WindowGroup { Viewfinder() } }
}

struct Viewfinder: View {
    @Environment(\.scenePhase) private var scenePhase
    @Environment(\.openURL) private var openURL
    @StateObject private var camera = Camera()
    @State private var launched = false
    @State private var resultVisible = false

    var body: some View {
        ZStack {
            Color.black.ignoresSafeArea()
            if launched && camera.error == nil {
                Preview(camera: camera).ignoresSafeArea()
                VStack {
                    HStack {
                        Label(camera.status, systemImage: "scope")
                            .font(.footnote.monospaced())
                            .padding(12)
                            .background(.regularMaterial, in: Capsule())
                        Spacer()
                    }
                    Spacer()
                    Button {
                        camera.readText()
                        resultVisible = true
                    } label: {
                        Image(systemName: "text.viewfinder")
                            .font(.title2)
                            .frame(width: 64, height: 64)
                            .background(.regularMaterial, in: Circle())
                    }
                    .accessibilityLabel("Read text at the reticle")
                }
                .padding()
            } else {
                VStack(alignment: .leading, spacing: 18) {
                    Image(systemName: "scope").font(.largeTitle)
                    Text("RETICLE").font(.largeTitle.bold())
                    Text(camera.error ?? "Point your index finger at the subject and hold it steady. You can also tap anywhere in the viewfinder to focus.")
                        .foregroundStyle(.secondary)
                    Button(camera.permissionDenied ? "Open Settings" : "Launch Viewfinder") {
                        if camera.permissionDenied {
                            if let url = URL(string: UIApplication.openSettingsURLString) { openURL(url) }
                        } else {
                            launched = true
                            camera.start()
                        }
                    }
                    .buttonStyle(.borderedProminent)
                    .controlSize(.large)
                }
                .padding(28)
            }
        }
        .preferredColorScheme(.dark)
        .onChange(of: scenePhase) { _, phase in
            if phase == .active && launched { camera.start() }
            if phase == .background { camera.stop() }
        }
        .sheet(isPresented: $resultVisible) {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    Text("Text at reticle").font(.title2.bold())
                    Text(camera.text).textSelection(.enabled)
                    Button("Done") { resultVisible = false }
                        .buttonStyle(.borderedProminent)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(24)
            }
            .presentationDetents([.medium, .large])
        }
    }
}

final class Camera: NSObject, ObservableObject, AVCaptureVideoDataOutputSampleBufferDelegate {
    let session = AVCaptureSession()
    private let queue = DispatchQueue(label: "reticle.capture", qos: .userInitiated)
    private let handPose = VNDetectHumanHandPoseRequest()
    private var lens: AVCaptureDevice?
    private var lastFrame: CFTimeInterval = -.infinity
    private var lastFocus: CFTimeInterval = -.infinity
    private var candidate: (point: CGPoint, since: CFTimeInterval)?
    private var requestedFocus: CGPoint?
    private var latestBuffer: CVPixelBuffer?
    private var region = CGRect(x: 0.325, y: 0.325, width: 0.35, height: 0.35)
    private var startsAllowed = false
    private var startGeneration = 0
    private var tapOverrideUntil: CFTimeInterval = 0
    var frame: ((CGPoint?, CGSize) -> Void)?

    @Published private(set) var status = "Aiming"
    @Published private(set) var error: String?
    @Published private(set) var permissionDenied = false
    @Published private(set) var text = ""

    func start() {
        error = nil
        permissionDenied = false
        queue.async {
            self.startsAllowed = true
            self.startGeneration += 1
            let generation = self.startGeneration
            AVCaptureDevice.requestAccess(for: .video) { granted in
                self.queue.async {
                    guard self.startsAllowed, generation == self.startGeneration else { return }
                    guard granted else {
                        DispatchQueue.main.async {
                            self.permissionDenied = true
                            self.error = "Allow Camera access in Settings to use the viewfinder."
                        }
                        return
                    }
                    self.startSession()
                }
            }
        }
    }

    private func startSession() {
        if lens == nil {
            session.beginConfiguration()
            defer { session.commitConfiguration() }
            session.sessionPreset = .hd1280x720
            let output = AVCaptureVideoDataOutput()
            output.alwaysDiscardsLateVideoFrames = true
            guard let device = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .back),
                  let input = try? AVCaptureDeviceInput(device: device),
                  session.canAddInput(input), session.canAddOutput(output) else {
                DispatchQueue.main.async { self.error = "The rear camera is unavailable." }
                return
            }
            session.addInput(input)
            session.addOutput(output)
            if let connection = output.connection(with: .video), connection.isVideoRotationAngleSupported(90) {
                connection.videoRotationAngle = 90
            }
            lens = device
            handPose.maximumHandCount = 1
            output.setSampleBufferDelegate(self, queue: queue)
        }
        if !session.isRunning { session.startRunning() }
    }

    func stop() {
        queue.async {
            self.startsAllowed = false
            self.startGeneration += 1
            self.session.stopRunning()
            self.latestBuffer = nil
            self.candidate = nil
            self.requestedFocus = nil
        }
    }

    func focus(_ point: CGPoint?, manually: Bool = false) {
        queue.async {
            let now = CACurrentMediaTime()
            if !manually && now < self.tapOverrideUntil { return }
            guard let point else {
                self.candidate = nil
                return
            }
            guard let lens = self.lens, lens.isFocusPointOfInterestSupported else {
                DispatchQueue.main.async { self.status = "Autofocus" }
                return
            }
            func distance(_ a: CGPoint, _ b: CGPoint) -> CGFloat { hypot(a.x - b.x, a.y - b.y) }
            if !manually {
                if self.candidate == nil || distance(self.candidate!.point, point) > 0.025 {
                    self.candidate = (point, now)
                    return
                }
                guard let candidate = self.candidate, now - candidate.since >= 0.35,
                      now - self.lastFocus >= 0.8,
                      self.requestedFocus.map({ distance($0, point) > 0.045 }) ?? true else { return }
            }
            let mode: AVCaptureDevice.FocusMode = lens.isFocusModeSupported(.continuousAutoFocus) ? .continuousAutoFocus : .autoFocus
            guard lens.isFocusModeSupported(mode) else { return }
            do {
                try lens.lockForConfiguration()
                defer { lens.unlockForConfiguration() }
                lens.focusPointOfInterest = point
                lens.focusMode = mode
                if manually { self.tapOverrideUntil = now + 1.5 }
                self.lastFocus = now
                self.requestedFocus = point
                DispatchQueue.main.async { self.status = "Focus requested" }
            } catch {
                DispatchQueue.main.async { self.status = "Focus unavailable" }
            }
        }
    }

    func captureOutput(_ output: AVCaptureOutput, didOutput sample: CMSampleBuffer, from connection: AVCaptureConnection) {
        guard let buffer = CMSampleBufferGetImageBuffer(sample) else { return }
        latestBuffer = buffer
        let now = CACurrentMediaTime()
        guard now - lastFrame >= 1.0 / 15.0 else { return }
        lastFrame = now
        let handler = VNImageRequestHandler(cvPixelBuffer: buffer, orientation: .up)
        let size = CGSize(width: CGFloat(CVPixelBufferGetWidth(buffer)), height: CGFloat(CVPixelBufferGetHeight(buffer)))
        var target: CGPoint?
        if (try? handler.perform([handPose])) != nil,
           let hand = handPose.results?.first,
           let tip = try? hand.recognizedPoint(.indexTip),
           let base = try? hand.recognizedPoint(.indexMCP),
           tip.confidence > 0.5, base.confidence > 0.4 {
            let extend: CGFloat = 0.25
            let x = tip.location.x + extend * (tip.location.x - base.location.x)
            let y = tip.location.y + extend * (tip.location.y - base.location.y)
            target = CGPoint(x: min(0.99, max(0.01, x)), y: min(0.99, max(0.01, y)))
        }
        let point = target
        let center = point ?? CGPoint(x: 0.5, y: 0.5)
        region.origin = CGPoint(x: min(0.65, max(0, center.x - 0.175)), y: min(0.65, max(0, center.y - 0.175)))
        DispatchQueue.main.async { [weak self] in self?.frame?(point, size) }
    }

    func readText() {
        text = "Reading…"
        queue.async {
            guard let buffer = self.latestBuffer else {
                DispatchQueue.main.async { self.text = "Wait for the camera to start." }
                return
            }
            let request = VNRecognizeTextRequest()
            request.recognitionLevel = .accurate
            request.regionOfInterest = self.region
            let handler = VNImageRequestHandler(cvPixelBuffer: buffer, orientation: .up)
            do {
                try handler.perform([request])
                let value = request.results?.compactMap { $0.topCandidates(1).first?.string }.joined(separator: "\n") ?? ""
                DispatchQueue.main.async { self.text = value.isEmpty ? "No clear text. Try a closer, well-lit target." : value }
            } catch {
                DispatchQueue.main.async { self.text = "Text recognition stopped. Try again." }
            }
        }
    }
}

struct Preview: UIViewRepresentable {
    let camera: Camera
    func makeUIView(context: Context) -> FinderView {
        let view = FinderView()
        view.preview.session = camera.session
        view.focus = { point, manual in camera.focus(point, manually: manual) }
        camera.frame = { [weak view] point, size in view?.aim(point, size: size) }
        return view
    }
    func updateUIView(_ uiView: FinderView, context: Context) {}
}

final class FinderView: UIView {
    override class var layerClass: AnyClass { AVCaptureVideoPreviewLayer.self }
    var preview: AVCaptureVideoPreviewLayer { layer as! AVCaptureVideoPreviewLayer }
    var focus: ((CGPoint?, Bool) -> Void)?
    private let crosshair = CAShapeLayer()
    private var manualUntil: CFTimeInterval = 0

    override init(frame: CGRect) {
        super.init(frame: frame)
        preview.videoGravity = .resizeAspectFill
        crosshair.strokeColor = UIColor.systemYellow.cgColor
        crosshair.fillColor = UIColor.clear.cgColor
        crosshair.lineWidth = 2
        crosshair.isHidden = true
        layer.addSublayer(crosshair)
        addGestureRecognizer(UITapGestureRecognizer(target: self, action: #selector(tapped(_:))))
    }
    required init?(coder: NSCoder) { fatalError("Use programmatic initialization.") }

    override func layoutSubviews() {
        super.layoutSubviews()
        orientPreview()
        crosshair.frame = bounds
    }

    private func orientPreview() {
        if let connection = preview.connection, connection.isVideoRotationAngleSupported(90),
           connection.videoRotationAngle != 90 {
            connection.videoRotationAngle = 90
        }
    }

    func aim(_ point: CGPoint?, size: CGSize) {
        orientPreview()
        guard CACurrentMediaTime() >= manualUntil else { return }
        guard let point, size.width > 0, size.height > 0 else {
            crosshair.isHidden = true
            focus?(nil, false)
            return
        }
        let scale = max(bounds.width / size.width, bounds.height / size.height)
        let position = CGPoint(
            x: bounds.midX + (point.x - 0.5) * size.width * scale,
            y: bounds.midY + (0.5 - point.y) * size.height * scale
        )
        guard bounds.contains(position) else {
            crosshair.isHidden = true
            focus?(nil, false)
            return
        }
        show(position)
        focus?(preview.captureDevicePointConverted(fromLayerPoint: position), false)
    }

    @objc private func tapped(_ recognizer: UITapGestureRecognizer) {
        let position = recognizer.location(in: self)
        manualUntil = CACurrentMediaTime() + 1.5
        show(position)
        focus?(preview.captureDevicePointConverted(fromLayerPoint: position), true)
    }

    private func show(_ center: CGPoint) {
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        crosshair.path = UIBezierPath(roundedRect: CGRect(x: center.x - 20, y: center.y - 20, width: 40, height: 40), cornerRadius: 5).cgPath
        crosshair.isHidden = false
        CATransaction.commit()
    }
}
