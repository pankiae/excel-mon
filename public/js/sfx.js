import { state } from './state.js';

let audioCtx = null;

function getCtx() {
  if (state.bossMode || state.sfxMuted) return null;
  if (!audioCtx) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    audioCtx = new AudioContext();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function tone(freq, endFreq, duration, type = 'sine', gainVal = 0.12) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq && endFreq !== freq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
  }
  gain.gain.setValueAtTime(gainVal, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration);
}

function noiseBurst(duration, filterFreq = 1200, gainVal = 0.1) {
  const ctx = getCtx();
  if (!ctx) return;
  const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;

  const gain = ctx.createGain();
  const now = ctx.currentTime;
  gain.gain.setValueAtTime(gainVal, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(now);
}

export const sfx = {
  playJump() {
    tone(260, 520, 0.11, 'triangle', 0.09);
  },
  playDash() {
    noiseBurst(0.12, 1800, 0.11);
    tone(420, 180, 0.12, 'sawtooth', 0.06);
  },
  playPunch() {
    noiseBurst(0.08, 600, 0.14);
    tone(160, 55, 0.09, 'square', 0.1);
  },
  playHit() {
    noiseBurst(0.09, 900, 0.13);
    tone(190, 70, 0.1, 'sawtooth', 0.11);
  },
  playShoot(el) {
    if (el === 'fire') {
      noiseBurst(0.14, 700, 0.12);
      tone(320, 120, 0.14, 'sawtooth', 0.08);
    } else if (el === 'water') {
      noiseBurst(0.13, 2200, 0.1);
      tone(520, 280, 0.13, 'sine', 0.09);
    } else if (el === 'earth') {
      tone(130, 48, 0.16, 'triangle', 0.15);
    } else if (el === 'air') {
      noiseBurst(0.15, 3200, 0.1);
      tone(680, 920, 0.12, 'sine', 0.06);
    } else {
      tone(440, 220, 0.1, 'triangle', 0.09);
    }
  },
  playPickup(type) {
    if (type === 'hazard') {
      noiseBurst(0.22, 400, 0.18);
      tone(150, 42, 0.25, 'sawtooth', 0.15);
    } else if (type === 'freeze') {
      tone(880, 1320, 0.18, 'sine', 0.1);
    } else {
      tone(523, 784, 0.14, 'triangle', 0.11);
    }
  },
  playCombo() {
    noiseBurst(0.2, 1100, 0.14);
    tone(300, 620, 0.22, 'sawtooth', 0.1);
  },
  playKO() {
    tone(440, 220, 0.18, 'sawtooth', 0.14);
    setTimeout(() => tone(220, 110, 0.28, 'sawtooth', 0.14), 140);
  }
};
