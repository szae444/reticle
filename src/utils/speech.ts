export function stopSpeech() {
  window.speechSynthesis?.cancel();
}
export function speak(text: string) {
  stopSpeech();
  const voice = window.speechSynthesis
    ?.getVoices()
    .find((v) => v.localService && v.lang.startsWith("en"));
  if (!voice) return false;
  const line = new SpeechSynthesisUtterance(text);
  line.voice = voice;
  window.speechSynthesis.speak(line);
  return true;
}
