import { state } from './state.js';

let audioCtx = null;
let masterGain = null;

function getCtx() {
  if (state.bossMode || state.sfxMuted) return null;
  if (!audioCtx) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    audioCtx = new AudioContext();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = 0.85;
    masterGain.connect(audioCtx.destination);
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function tone(freq, endFreq, duration, type = 'sine', gainVal = 0.12, delay = 0) {
  const ctx = getCtx();
  if (!ctx || !masterGain) return;
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (endFreq && endFreq !== freq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), start + duration);
  }
  gain.gain.setValueAtTime(gainVal, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
  osc.connect(gain);
  gain.connect(masterGain);
  osc.start(start);
  osc.stop(start + duration);
}

function noiseBurst(duration, filterFreq = 1200, gainVal = 0.1, delay = 0, q = 1.2) {
  const ctx = getCtx();
  if (!ctx || !masterGain) return;
  const start = ctx.currentTime + delay;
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
  filter.Q.value = q;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(gainVal, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + duration);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(masterGain);
  src.start(start);
}

export const sfx = {
  playJump() {
    tone(260, 520, 0.11, 'triangle', 0.09);
  },
  playDash() {
    noiseBurst(0.12, 1800, 0.12);
    tone(420, 180, 0.12, 'sawtooth', 0.06);
  },
  playWebZip() {
    noiseBurst(0.09, 2800, 0.09);
    tone(520, 980, 0.1, 'sine', 0.08);
  },
  playSwing(isKick = false) {
    if (isKick) {
      noiseBurst(0.14, 900, 0.13);
      tone(240, 110, 0.13, 'triangle', 0.09);
    } else {
      noiseBurst(0.08, 1500, 0.1);
      tone(320, 160, 0.07, 'triangle', 0.06);
    }
  },
  playPunch() {
    noiseBurst(0.09, 650, 0.16);
    tone(175, 52, 0.1, 'square', 0.12);
  },
  playHit(heavy = false) {
    noiseBurst(heavy ? 0.14 : 0.09, heavy ? 550 : 950, heavy ? 0.18 : 0.13);
    tone(heavy ? 150 : 200, heavy ? 42 : 70, heavy ? 0.14 : 0.1, 'sawtooth', heavy ? 0.14 : 0.11);
  },
  playBowRelease(isQuad = false) {
    tone(380, 190, 0.1, 'triangle', 0.1);
    noiseBurst(0.06, 2400, 0.08);
    if (isQuad) {
      tone(520, 260, 0.12, 'sawtooth', 0.09, 0.04);
      tone(660, 330, 0.14, 'sawtooth', 0.09, 0.08);
    }
  },
  playShoot(el) {
    if (el === 'fire') {
      // Clash of Clans Wizard-style Fireball: arcane spark + punchy flame fwoosh + sizzle
      tone(880, 1680, 0.075, 'triangle', 0.11, 0);
      tone(420, 140, 0.16, 'sawtooth', 0.09, 0.02);
      noiseBurst(0.18, 950, 0.16, 0.01, 0.9);
      noiseBurst(0.14, 2400, 0.09, 0.06, 1.5);
    } else if (el === 'water') {
      noiseBurst(0.14, 2200, 0.11);
      tone(520, 280, 0.13, 'sine', 0.09);
    } else if (el === 'earth') {
      tone(135, 48, 0.16, 'triangle', 0.15);
      noiseBurst(0.12, 420, 0.12);
    } else if (el === 'air') {
      noiseBurst(0.15, 3200, 0.11);
      tone(680, 960, 0.12, 'sine', 0.07);
    } else {
      this.playBowRelease(false);
    }
  },
  playSkill(el) {
    if (el === 'fire') {
      // Molotov Cocktail: glass bottle shatter + fuel ignition THOOM + roaring flame crackle
      // 1. Glass bottle shatter pings
      const glassFreqs = [3200, 4450, 2750, 5100, 3800];
      glassFreqs.forEach((f, idx) => {
        tone(f, f * 0.88, 0.055, 'sine', 0.08, idx * 0.016);
      });
      noiseBurst(0.09, 4200, 0.16, 0, 1.8);
      // 2. Fuel ignition whoosh & roaring fire pool
      tone(190, 52, 0.34, 'sawtooth', 0.15, 0.06);
      noiseBurst(0.42, 520, 0.2, 0.06, 0.7);
      noiseBurst(0.32, 1650, 0.11, 0.12, 1.4);
    } else if (el === 'water') {
      noiseBurst(0.3, 1900, 0.13);
      tone(420, 640, 0.22, 'sine', 0.09);
    } else if (el === 'earth') {
      noiseBurst(0.24, 320, 0.18);
      tone(110, 38, 0.26, 'square', 0.14);
    } else if (el === 'air') {
      noiseBurst(0.32, 2600, 0.14);
      tone(360, 780, 0.28, 'triangle', 0.09);
    }
  },
  playSlip() {
    noiseBurst(0.12, 2400, 0.1);
    tone(620, 260, 0.16, 'sine', 0.09);
  },
  playHeal() {
    tone(523, 659, 0.12, 'sine', 0.08);
    tone(659, 784, 0.14, 'sine', 0.08, 0.09);
  },
  playPickup(type) {
    if (type === 'hazard') {
      noiseBurst(0.24, 400, 0.19);
      tone(150, 42, 0.25, 'sawtooth', 0.15);
    } else if (type === 'freeze') {
      tone(880, 1320, 0.18, 'sine', 0.1);
      tone(1100, 1560, 0.16, 'triangle', 0.08, 0.08);
    } else {
      tone(523, 784, 0.14, 'triangle', 0.11);
      tone(784, 1046, 0.14, 'triangle', 0.1, 0.08);
    }
  },
  playCombo() {
    noiseBurst(0.24, 1100, 0.15);
    tone(300, 640, 0.24, 'sawtooth', 0.11);
    tone(450, 900, 0.2, 'triangle', 0.09, 0.08);
  },
  playCountdown(num) {
    if (num > 0) {
      tone(440, 440, 0.12, 'sine', 0.1);
    } else {
      // FIGHT! gong
      tone(523, 784, 0.26, 'sawtooth', 0.13);
      tone(659, 1046, 0.28, 'triangle', 0.12, 0.06);
    }
  },
  playKO() {
    tone(440, 220, 0.18, 'sawtooth', 0.14);
    tone(220, 110, 0.28, 'sawtooth', 0.14, 0.14);
  },
  playRoundWin(matchOver = false) {
    tone(523, 523, 0.12, 'triangle', 0.12, 0);
    tone(659, 659, 0.12, 'triangle', 0.12, 0.11);
    tone(784, 784, 0.16, 'triangle', 0.13, 0.22);
    if (matchOver) {
      tone(1046, 1046, 0.34, 'triangle', 0.14, 0.36);
    }
  }
};
