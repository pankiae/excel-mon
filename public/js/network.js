import { state } from './state.js';
import {
  updateHud,
  setScores,
  setRound,
  setFormula,
  setStatus,
  setRoomLabel,
  showBanner,
  hideBanner
} from './hud.js';

export function createNetwork() {
  const socket = io();
  const params = new URLSearchParams(window.location.search);
  const roomId = params.get('room') || 'Sheet1';
  setRoomLabel(roomId);
  socket.emit('joinRoom', { roomId });

  function syncRoomState(roomState) {
    state.players = roomState.players || {};
    state.roundOver = !!roomState.roundOver;
    setFormula(roomState.formula || '=READY()');
    setRound(roomState.round || 1);
    setScores(roomState.scores);
    updateHud();
  }

  socket.on('roomFull', () => {
    setStatus('Room is full (2/2). Try ?room=Sheet2');
    showBanner('ROOM FULL — Try ?room=Sheet2');
  });

  socket.on('init', ({ id, slot, roomState }) => {
    state.myId = id;
    state.mySlot = slot;
    syncRoomState(roomState);
    const p = roomState.players[id];
    if (p) {
      state.me.x = p.x;
      state.me.y = p.y;
      state.me.facing = p.facing;
      state.me.hp = p.hp;
    }
    setStatus(`You: P${slot} (${slot === 1 ? 'Red' : 'Blue'})`);
  });

  socket.on('roomUpdate', syncRoomState);

  socket.on('opponentState', (oppState) => {
    if (state.players[oppState.id]) {
      Object.assign(state.players[oppState.id], oppState);
    }
  });

  socket.on('hitApplied', ({ targetId, damage, kx, ky, targetHp, formula }) => {
    setFormula(formula);
    if (state.players[targetId]) state.players[targetId].hp = targetHp;
    if (targetId === state.myId) {
      state.me.hp = targetHp;
      state.me.vx += kx;
      state.me.vy += ky;
      state.me.web = null;
    }
    const t = targetId === state.myId ? state.me : state.players[targetId];
    if (t) {
      state.hitEffects.push({ x: t.x, y: t.y, text: `-${damage}`, life: 0.6, color: '#d93025' });
    }
    updateHud();
  });

  socket.on('opponentWebShot', (proj) => {
    state.webProjectiles.push({ ...proj, fromMe: false });
  });

  socket.on('webbed', ({ targetId, damage, targetHp, durationMs, formula }) => {
    setFormula(formula);
    if (state.players[targetId]) state.players[targetId].hp = targetHp;
    if (targetId === state.myId) {
      state.me.hp = targetHp;
      state.me.webbedUntil = performance.now() + durationMs;
      state.me.vx *= 0.3;
    }
    const t = targetId === state.myId ? state.me : state.players[targetId];
    if (t) {
      state.hitEffects.push({ x: t.x, y: t.y, text: `WEBBED -${damage}`, life: 0.8, color: '#1a73e8' });
    }
    updateHud();
  });

  socket.on('respawnSolo', ({ x, y, hp }) => {
    state.me.x = x;
    state.me.y = y;
    state.me.vx = 0;
    state.me.vy = 0;
    state.me.hp = hp;
    state.me.web = null;
    updateHud();
  });

  socket.on('roundEnd', ({ winnerSlot, scores, formula }) => {
    state.roundOver = true;
    setFormula(formula);
    setScores(scores);
    showBanner(`P${winnerSlot} WINS THE ROUND!`);
  });

  socket.on('roundStart', (roomState) => {
    state.roundOver = false;
    hideBanner();
    syncRoomState(roomState);
    const p = state.players[state.myId];
    if (p) {
      state.me.x = p.x;
      state.me.y = p.y;
      state.me.vx = 0;
      state.me.vy = 0;
      state.me.hp = p.hp;
      state.me.facing = p.facing;
      state.me.web = null;
      state.me.webbedUntil = 0;
    }
    updateHud();
  });

  return {
    emitPlayerState: (payload) => socket.emit('playerState', payload),
    emitMeleeHit: (payload) => socket.emit('meleeHit', payload),
    emitFireWebShot: (proj) => socket.emit('fireWebShot', proj),
    emitWebShotHit: (targetId) => socket.emit('webShotHit', { targetId }),
    emitRingOut: () => socket.emit('ringOut')
  };
}
