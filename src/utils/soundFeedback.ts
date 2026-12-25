let audio: AudioContext | undefined;
export function unlockSound() {
  try {
    audio ??= new AudioContext();
    void audio.resume().catch(() => {});
  } catch {
    /* Optional feedback. */
  }
}
export function tick(shutter = false) {
  if (!audio || audio.state !== "running") return;
  const tone = audio.createOscillator(),
    gain = audio.createGain(),
    now = audio.currentTime;
  tone.type = shutter ? "triangle" : "sine";
  tone.frequency.setValueAtTime(shutter ? 540 : 880, now);
  tone.frequency.exponentialRampToValueAtTime(shutter ? 120 : 600, now + 0.065);
  gain.gain.setValueAtTime(0.08, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
  tone.connect(gain).connect(audio.destination);
  tone.start();
  tone.stop(now + 0.08);
}
