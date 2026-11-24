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

  const joinModal = document.getElementById('join-modal');
  const nameInput = document.getElementById('player-name-input');
  const btnTeamA = document.getElementById('btn-team-a');
  const btnTeamB = document.getElementById('btn-team-b');
  const teamACountEl = document.getElementById('team-a-count');
  const teamBCountEl = document.getElementById('team-b-count');
  const joinErrorEl = document.getElementById('join-error');

  // Fetch initial team counts for the join modal
  socket.emit('getLobbyInfo', { roomId });

  function updateLobbyCounts(counts, maxPerTeam = 4) {
    if (!counts) return;
    teamACountEl.textContent = `${counts.A} / ${maxPerTeam}`;
    teamBCountEl.textContent = `${counts.B} / ${maxPerTeam}`;
    btnTeamA.disabled = counts.A >= maxPerTeam;
    btnTeamB.disabled = counts.B >= maxPerTeam;
  }

  function attemptJoin(team) {
    const name = nameInput.value.trim();
    if (!name) {
      joinErrorEl.textContent = 'Please enter your name first.';
      nameInput.focus();
      return;
    }
    joinErrorEl.textContent = '';
    socket.emit('joinRoom', { roomId, name, team });
  }

  btnTeamA.addEventListener('click', () => attemptJoin('A'));
  btnTeamB.addEventListener('click', () => attemptJoin('B'));
  nameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      if (!btnTeamA.disabled) attemptJoin('A');
      else if (!btnTeamB.disabled) attemptJoin('B');
    }
  });
  nameInput.focus();

  function syncRoomState(roomState) {
    state.players = roomState.players || {};
    state.roundOver = !!roomState.roundOver;
    if (!state.bossMode) setFormula(roomState.formula || '=READY()');
    setRound(roomState.round || 1);
    setScores(roomState.scores);
    if (roomState.teamCounts) updateLobbyCounts(roomState.teamCounts);
    updateHud();
  }

  socket.on('lobbyUpdate', ({ roomId: rId, teamCounts, maxPerTeam }) => {
    if (rId === roomId) {
      updateLobbyCounts(teamCounts, maxPerTeam);
    }
  });

  socket.on('teamFull', ({ team, teamCounts }) => {
    updateLobbyCounts(teamCounts);
    joinErrorEl.textContent = `Team ${team} is full (4/4). Choose the other team.`;
  });

  socket.on('init', ({ id, name, team, roomState }) => {
    state.joined = true;
    state.myId = id;
    state.myName = name;
    state.myTeam = team;
    joinModal.classList.add('hidden');

    syncRoomState(roomState);
    const p = roomState.players[id];
    if (p) {
      state.me.x = p.x;
      state.me.y = p.y;
      state.me.facing = p.facing;
      state.me.hp = p.hp;
    }
    setStatus(`${name} · Team ${team} (${team === 'A' ? 'Red' : 'Blue'})`);
    updateHud();
  });

  socket.on('roomUpdate', syncRoomState);

  socket.on('opponentState', (oppState) => {
    if (state.players[oppState.id]) {
      Object.assign(state.players[oppState.id], oppState);
    }
  });

  socket.on('hitApplied', ({ targetId, damage, kx, ky, targetHp, formula }) => {
    if (!state.bossMode) setFormula(formula);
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
    if (!state.bossMode) setFormula(formula);
    if (state.players[targetId]) state.players[targetId].hp = targetHp;
    if (targetId === state.myId) {
      state.me.hp = targetHp;
      state.me.webbedUntil = performance.now() + durationMs;
      state.me.vx *= 0.3;
    }
    const t = targetId === state.myId ? state.me : state.players[targetId];
    if (t) {
      state.hitEffects.push({ x: t.x, y: t.y, text: `-${damage}`, life: 0.7, color: '#1a73e8' });
    }
    updateHud();
  });

  socket.on('roundEnd', ({ winnerTeam, scores, formula }) => {
    state.roundOver = true;
    if (!state.bossMode) {
      setFormula(formula);
      showBanner(`TEAM ${winnerTeam} WINS THE ROUND!`);
    }
    setScores(scores);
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
    emitWebShotHit: (targetId) => socket.emit('webShotHit', { targetId })
  };
}
