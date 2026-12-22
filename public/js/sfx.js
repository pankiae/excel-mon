import { state } from './state.js';
import { AVATARS } from '../avatars/index.js';

let audioCtx = null;
let masterGain = null;
const rawArrayBuffers = {};
const rawFetchPromises = {};
const sampleBuffers = {};
const sampleLoading = {};

const SAMPLE_URLS = {};
for (const av of Object.values(AVATARS)) {
  if (av.audio?.shot?.url) SAMPLE_URLS[`${av.id}_shot`] = av.audio.shot.url;
  if (av.audio?.skill?.url) SAMPLE_URLS[`${av.id}_skill`] = av.audio.skill.url;
  if (av.audio?.skillBurn?.url) SAMPLE_URLS[`${av.id}_skillBurn`] = av.audio.skillBurn.url;
}

function fetchRawSample(key) {
  if (rawArrayBuffers[key]) return Promise.resolve(rawArrayBuffers[key]);
  if (rawFetchPromises[key]) return rawFetchPromises[key];
  const url = SAMPLE_URLS[key];
  if (!url) return Promise.resolve(null);
  rawFetchPromises[key] = fetch(url, { cache: 'force-cache' })
    .then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`HTTP ${r.status}`))))
    .then(buf => {
      rawArrayBuffers[key] = buf;
      return buf;
    })
    .catch(() => {
      rawFetchPromises[key] = null;
      return null;
    });
  return rawFetchPromises[key];
}

// Pre-fetch every avatar audio file into local browser memory immediately on page load
Object.keys(SAMPLE_URLS).forEach(fetchRawSample);

function ensureAudioCtx() {
  if (!audioCtx) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    audioCtx = new AudioContext();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = 0.85;
    masterGain.connect(audioCtx.destination);
    preloadAllSamples();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function getCtx() {
  if (state.bossMode || state.sfxMuted) return null;
  return ensureAudioCtx();
}

function loadSample(key) {
  if (sampleBuffers[key]) return Promise.resolve(sampleBuffers[key]);
  if (sampleLoading[key]) return sampleLoading[key];
  const ctx = ensureAudioCtx();
  if (!ctx || !SAMPLE_URLS[key]) return Promise.resolve(null);
  sampleLoading[key] = fetchRawSample(key)
    .then(buf => (buf ? ctx.decodeAudioData(buf.slice(0)) : null))
    .then(decoded => {
      if (decoded) sampleBuffers[key] = decoded;
      return decoded;
    })
    .catch(() => {
      sampleLoading[key] = null;
      return null;
    });
  return sampleLoading[key];
}

function preloadAllSamples() {
  Object.keys(SAMPLE_URLS).forEach(loadSample);
}

// Unlock Web Audio & decode all samples on the very first user gesture so shot #1 never misses
function unlockAudio() {
  ensureAudioCtx();
  preloadAllSamples();
}
if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', unlockAudio, { once: true, passive: true });
  window.addEventListener('keydown', unlockAudio, { once: true, passive: true });
}

function playBufferNow(ctx, buffer, { gainVal = 0.9, maxDuration = null, targetDuration = null, fadeOut = 0.25, rate = 1.0 } = {}) {
  if (!ctx || !masterGain || !buffer) return;
  const now = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = buffer;

  // Use at least the requested rate (e.g. 4x for shots); if targetDuration is shorter, speed up further
  const effectiveRate = targetDuration ? Math.max(rate, buffer.duration / targetDuration) : rate;
  src.playbackRate.value = effectiveRate;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(gainVal, now);

  const playDur = maxDuration
    ? Math.min(maxDuration, buffer.duration / effectiveRate)
    : buffer.duration / effectiveRate;
  if (fadeOut > 0 && playDur > fadeOut) {
    gain.gain.setValueAtTime(gainVal, now + playDur - fadeOut);
    gain.gain.exponentialRampToValueAtTime(0.001, now + playDur);
  }

  src.connect(gain);
  gain.connect(masterGain);
  src.start(now);
  src.stop(now + playDur);
}

function playSample(key, opts = {}) {
  const ctx = getCtx();
  if (!ctx || !masterGain) return false;
  const buffer = sampleBuffers[key];
  if (buffer) {
    playBufferNow(ctx, buffer, opts);
    return true;
  }
  // If still decoding on the first click, play as soon as decode finishes instead of dropping it
  loadSample(key).then(decoded => {
    if (decoded && !state.bossMode && !state.sfxMuted) {
      playBufferNow(ctx, decoded, opts);
    }
  });
  return true;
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
    const av = AVATARS[el];
    if (av?.audio?.shot?.url) {
      const cfg = av.audio.shot;
      if (playSample(`${av.id}_shot`, { gainVal: cfg.gain, targetDuration: cfg.targetDuration, fadeOut: cfg.fadeOut, rate: 4.0 })) {
        return;
      }
    }
    if (el === 'fire') {
      tone(420, 140, 0.16, 'sawtooth', 0.09, 0.02);
      noiseBurst(0.18, 950, 0.16, 0.01, 0.9);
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
    const av = AVATARS[el];
    if (av?.audio?.skill?.url) {
      const cfg = av.audio.skill;
      if (playSample(`${av.id}_skill`, { gainVal: cfg.gain, maxDuration: cfg.maxDuration, fadeOut: cfg.fadeOut })) {
        return;
      }
    }
    if (el === 'fire') {
      // Pre-warm audio & play subtle drop whoosh; real wood fire sample plays when Q lands & burns
      getCtx();
      noiseBurst(0.24, 620, 0.14, 0, 0.8);
      tone(240, 95, 0.22, 'sawtooth', 0.08, 0);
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
  playFireWoodBurn(duration) {
    const cfg = AVATARS.fire.audio.skillBurn;
    playSample('fire_skillBurn', {
      gainVal: cfg.gain,
      maxDuration: duration || cfg.maxDuration,
      fadeOut: cfg.fadeOut,
      rate: 1.0
    });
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
