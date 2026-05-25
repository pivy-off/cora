/** Subtle UI sounds via Web Audio API — optional, off by default */

let ctx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) ctx = new AudioContext();
  return ctx;
}

function playTone(
  frequency: number,
  duration: number,
  volume = 0.08,
  type: OscillatorType = "sine"
) {
  const audio = getCtx();
  if (!audio) return;

  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.value = frequency;
  gain.gain.value = volume;
  gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + duration);
  osc.connect(gain);
  gain.connect(audio.destination);
  osc.start();
  osc.stop(audio.currentTime + duration);
}

export function playListenStart() {
  playTone(440, 0.08, 0.06);
}

export function playListenEnd() {
  playTone(523, 0.1, 0.05);
}

export function playSuccess() {
  playTone(659, 0.12, 0.07);
  setTimeout(() => playTone(784, 0.15, 0.06), 80);
}

export function playTap() {
  playTone(380, 0.05, 0.04);
}
