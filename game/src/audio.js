// VOID CHART — audio.js: every sound is synthesized with WebAudio. No audio
// files, no network: a noise buffer for the engine, sine blips for the scan,
// a little arpeggio for a discovery, a low thud for impacts, and a quiet
// two-note drone underneath it all. Created on the first user gesture.

export function createAudio() {
  return {
    ctx: null,
    master: null,
    thrustGain: null,
    thrustSrc: null,
    drone: null,
    muted: false,
    ready: false,
  };
}

export function ensureAudio(audio) {
  if (audio.ready) return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    audio.ctx = new Ctx();
    audio.master = audio.ctx.createGain();
    audio.master.gain.value = audio.muted ? 0 : 0.5;
    audio.master.connect(audio.ctx.destination);

    // Engine: looped white noise through a low-pass filter.
    const len = audio.ctx.sampleRate;
    const buffer = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    const noise = audio.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const filter = audio.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    audio.thrustGain = audio.ctx.createGain();
    audio.thrustGain.gain.value = 0;
    noise.connect(filter).connect(audio.thrustGain).connect(audio.master);
    noise.start();
    audio.thrustSrc = noise;

    // Ambient drone: two detuned sines, barely there.
    const droneGain = audio.ctx.createGain();
    droneGain.gain.value = 0.035;
    droneGain.connect(audio.master);
    for (const freq of [55, 55.7]) {
      const osc = audio.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      osc.connect(droneGain);
      osc.start();
    }
    audio.drone = droneGain;
    audio.ready = true;
  } catch {
    audio.ready = false;
  }
}

function blip(audio, freq, dur, type, vol, when = 0) {
  if (!audio.ready || audio.muted) return;
  const t = audio.ctx.currentTime + when;
  const osc = audio.ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  const gain = audio.ctx.createGain();
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(vol, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(audio.master);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

export function setThrust(audio, on, amount = 1) {
  if (!audio.ready) return;
  const target = on && !audio.muted ? 0.12 * amount : 0;
  audio.thrustGain.gain.setTargetAtTime(target, audio.ctx.currentTime, 0.08);
}

export function playScanPing(audio) {
  blip(audio, 880, 0.35, 'sine', 0.25);
  blip(audio, 1320, 0.5, 'sine', 0.18, 0.12);
}

export function playCharted(audio) {
  // A small rising arpeggio: the discovery landing.
  [523, 659, 784, 1046].forEach((freq, i) => blip(audio, freq, 0.4, 'triangle', 0.2, i * 0.09));
}

export function playThud(audio) {
  blip(audio, 90, 0.3, 'sine', 0.5);
  blip(audio, 55, 0.4, 'sine', 0.4, 0.02);
}

export function playMine(audio) {
  blip(audio, 1400, 0.12, 'square', 0.1);
  blip(audio, 1800, 0.15, 'square', 0.08, 0.07);
}

export function playAlarm(audio) {
  blip(audio, 620, 0.22, 'square', 0.12);
  blip(audio, 470, 0.22, 'square', 0.12, 0.24);
}

export function playDock(audio) {
  blip(audio, 392, 0.3, 'sine', 0.2);
  blip(audio, 523, 0.4, 'sine', 0.2, 0.14);
}

export function setMuted(audio, muted) {
  audio.muted = muted;
  if (audio.ready && audio.master) {
    audio.master.gain.setTargetAtTime(muted ? 0 : 0.5, audio.ctx.currentTime, 0.05);
  }
}
