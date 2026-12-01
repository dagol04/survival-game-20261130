// Tiny synthesised sounds, made with WebAudio and nothing else: no audio
// files, no network. Everything is a short oscillator or filtered-noise
// blip, started only after the player's first gesture (browsers demand it).

let context = null;
let muted = false;

function ensure() {
  if (context === null) {
    const AudioContext = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioContext) return null;
    context = new AudioContext();
  }
  if (context.state === 'suspended') void context.resume();
  return context;
}

/** Call from the first user gesture so later sounds are allowed to play. */
export function unlockAudio() {
  ensure();
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

function tone(freq, dur, type, gain, slideTo) {
  if (muted) return;
  const ctx = ensure();
  if (ctx === null) return;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
  amp.gain.setValueAtTime(gain, ctx.currentTime);
  amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
  osc.connect(amp);
  amp.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + dur + 0.02);
}

function noiseBurst(dur, gain, lowpass) {
  if (muted) return;
  const ctx = ensure();
  if (ctx === null) return;
  const length = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const amp = ctx.createGain();
  amp.gain.value = gain;
  source.connect(filter);
  filter.connect(amp);
  amp.connect(ctx.destination);
  source.start();
}

export const sfx = {
  chop() { noiseBurst(0.09, 0.5, 900); tone(140, 0.08, 'triangle', 0.25, 70); },
  pickup() { tone(660, 0.09, 'sine', 0.3, 990); },
  build() { tone(220, 0.12, 'square', 0.18, 330); tone(330, 0.14, 'square', 0.12, 440); },
  eat() { tone(520, 0.07, 'sine', 0.25, 700); tone(700, 0.08, 'sine', 0.2, 880); },
  hurt() { tone(180, 0.25, 'sawtooth', 0.3, 60); },
  wolfDie() { tone(320, 0.3, 'sawtooth', 0.22, 50); },
  growl() { tone(90, 0.5, 'sawtooth', 0.16, 55); },
  dawn() { tone(392, 0.3, 'sine', 0.2, 523); tone(523, 0.4, 'sine', 0.16, 659); },
  dusk() { tone(330, 0.4, 'sine', 0.18, 220); },
  denied() { tone(160, 0.12, 'square', 0.15, 120); },
  gameOver() { tone(392, 0.5, 'triangle', 0.25, 196); tone(262, 0.9, 'triangle', 0.22, 131); },
};
