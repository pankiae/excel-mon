import { state } from './state.js';
import { sfx } from './sfx.js';
import { AVATARS, getAvatar } from '../avatars/index.js';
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
  let roomId = params.get('room') || '';
  setRoomLabel(roomId || 'No Room');

  const joinModal = document.getElementById('join-modal');
  const stepName = document.getElementById('step-name');
  const stepRoom = document.getElementById('step-room');
  const stepLobby = document.getElementById('step-lobby');
  const nameInput = document.getElementById('player-name-input');
  const charCountEl = document.getElementById('name-char-count');
  const btnNameNext = document.getElementById('btn-name-next');
  const nameErrorEl = document.getElementById('name-error');
  const roomPlayerBadge = document.getElementById('room-player-badge');
  const btnModeCreate = document.getElementById('btn-mode-create');
  const btnModeJoin = document.getElementById('btn-mode-join');
  const roomInputLabel = document.getElementById('room-input-label');
  const roomNameInput = document.getElementById('room-name-input');
  const btnRoomSubmit = document.getElementById('btn-room-submit');
  const roomErrorEl = document.getElementById('room-error');
  const lobbyPlayerBadge = document.getElementById('lobby-player-badge');
  const slotsAEl = document.getElementById('slots-a');
  const slotsBEl = document.getElementById('slots-b');
  const teamACountEl = document.getElementById('team-a-count');
  const teamBCountEl = document.getElementById('team-b-count');
  const btnReady = document.getElementById('btn-ready');
  const btnStartMatch = document.getElementById('btn-start-match');
  const hostHintEl = document.getElementById('host-hint');
  const countdownBar = document.getElementById('countdown-bar');
  const countdownNum = document.getElementById('countdown-num');
  const joinErrorEl = document.getElementById('join-error');
  const elementPicker = document.getElementById('element-picker');
  const elementDescEl = document.getElementById('element-desc');
  const stylePicker = document.getElementById('style-picker');
  const styleDescEl = document.getElementById('style-desc');

  const ELEMENT_META = Object.fromEntries(
    Object.values(AVATARS).map((a) => [a.id, { icon: a.icon, desc: a.desc }])
  );

  const STYLE_META = {
    striker: { icon: '🥋', desc: 'Striker: Fast 3-hit melee combos & extended reach' },
    acrobat: { icon: '⚡', desc: 'Acrobat: Mid-air double jump, +12% speed & spinning air kicks' },
    sentinel: { icon: '🛡️', desc: 'Sentinel: -20% incoming damage & heavy knockback slams' },
    bender: { icon: '🎯', desc: 'Bender: Faster elemental shots & 3s Q skill cooldown' }
  };

  let chosenName = '';
  let chosenElement = 'fire';
  let chosenStyle = 'striker';
  let roomMode = 'create'; // 'create' | 'join'

  if (elementPicker) {
    elementPicker.addEventListener('click', (e) => {
      const btn = e.target.closest('.el-btn');
      if (!btn) return;
      const el = btn.dataset.element;
      if (!ELEMENT_META[el]) return;
      chosenElement = el;
      state.myElement = el;
      elementPicker.querySelectorAll('.el-btn').forEach(b => b.classList.toggle('active', b === btn));
      if (elementDescEl) elementDescEl.textContent = ELEMENT_META[el].desc;
      if (state.joined) {
        socket.emit('setElement', { element: el });
      }
      updateHud();
    });
  }

  if (stylePicker) {
    stylePicker.addEventListener('click', (e) => {
      const btn = e.target.closest('.style-btn');
      if (!btn) return;
      const st = btn.dataset.style;
      if (!STYLE_META[st]) return;
      chosenStyle = st;
      state.myStyle = st;
      stylePicker.querySelectorAll('.style-btn').forEach(b => b.classList.toggle('active', b === btn));
      if (styleDescEl) styleDescEl.textContent = STYLE_META[st].desc;
      if (state.joined) {
        socket.emit('setStyle', { style: st });
      }
      updateHud();
    });
  }

  // Step 1: 7-character name input (spaces included)
  nameInput.addEventListener('input', () => {
    if (nameInput.value.length > 7) {
      nameInput.value = nameInput.value.slice(0, 7);
    }
    charCountEl.textContent = `${nameInput.value.length}/7`;
    nameErrorEl.textContent = '';
  });

  function proceedToRoomChoice() {
    const raw = nameInput.value;
    if (raw.trim().length === 0) {
      nameErrorEl.textContent = 'Please enter a name (1–7 characters).';
      nameInput.focus();
      return;
    }
    if (raw.length > 7) {
      nameErrorEl.textContent = 'Name must be at most 7 characters.';
      return;
    }
    chosenName = raw;
    roomPlayerBadge.textContent = `Fighter: "${chosenName}"`;
    stepName.classList.add('hidden');
    stepRoom.classList.remove('hidden');
    if (roomId) roomNameInput.value = roomId;
    roomNameInput.focus();
  }

  btnNameNext.addEventListener('click', proceedToRoomChoice);
  nameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') proceedToRoomChoice();
  });
  nameInput.focus();

  // Step 2: Create Room or Join Room
  function setRoomMode(mode) {
    roomMode = mode;
    btnModeCreate.classList.toggle('active', mode === 'create');
    btnModeJoin.classList.toggle('active', mode === 'join');
    roomInputLabel.textContent = mode === 'create' ? 'New Room Name' : 'Existing Room Name';
    btnRoomSubmit.textContent = mode === 'create' ? 'Create & Enter Lobby →' : 'Join Room Lobby →';
    roomErrorEl.textContent = '';
    roomNameInput.focus();
  }

  btnModeCreate.addEventListener('click', () => setRoomMode('create'));
  btnModeJoin.addEventListener('click', () => setRoomMode('join'));

  function submitRoom() {
    const name = roomNameInput.value.trim();
    if (!name) {
      roomErrorEl.textContent = 'Please enter a room name.';
      roomNameInput.focus();
      return;
    }
    roomErrorEl.textContent = '';
    if (roomMode === 'create') {
      socket.emit('createRoom', { roomId: name });
    } else {
      socket.emit('checkJoinRoom', { roomId: name });
    }
  }

  btnRoomSubmit.addEventListener('click', submitRoom);
  roomNameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') submitRoom();
  });

  socket.on('roomError', ({ message }) => {
    roomErrorEl.textContent = message;
  });

  socket.on('roomReady', ({ roomId: confirmedRoom, hostId, canStart, slots, teamCounts, phase, countdown }) => {
    roomId = confirmedRoom;
    setRoomLabel(roomId);
    lobbyPlayerBadge.textContent = `Room: ${roomId} · "${chosenName}"`;
    stepRoom.classList.add('hidden');
    stepLobby.classList.remove('hidden');
    renderLobbySlots(slots, teamCounts, phase, countdown, hostId, canStart);
  });

  btnReady.addEventListener('click', () => {
    if (!state.joined) return;
    socket.emit('toggleReady');
  });

  btnStartMatch.addEventListener('click', () => {
    socket.emit('startMatch');
  });

  // Render the 4 boxes left (Team A) and 4 boxes right (Team B)
  function renderLobbySlots(slots, teamCounts, phase, countdown, hostId, canStart) {
    if (teamCounts) {
      teamACountEl.textContent = `${teamCounts.A} / 4`;
      teamBCountEl.textContent = `${teamCounts.B} / 4`;
    }

    const renderTeamColumn = (container, teamKey, teamSlots) => {
      container.innerHTML = '';
      for (let i = 0; i < 4; i++) {
        const occupant = teamSlots?.[i] || null;
        const box = document.createElement('div');
        box.className = `slot-box ${teamKey === 'A' ? 'team-a-slot' : 'team-b-slot'}`;

        if (occupant) {
          box.classList.add('occupied');
          if (occupant.id === state.myId) box.classList.add('mine');

          const nameSpan = document.createElement('span');
          nameSpan.className = 'slot-player-name';
          const elIcon = (ELEMENT_META[occupant.element] || ELEMENT_META.fire).icon;
          const stIcon = (STYLE_META[occupant.style] || STYLE_META.striker).icon;
          nameSpan.textContent = occupant.id === hostId
            ? `👑 ${elIcon}${stIcon} ${occupant.name}`
            : `${elIcon}${stIcon} ${occupant.name}`;

          const badge = document.createElement('span');
          badge.className = `ready-badge ${occupant.ready ? 'is-ready' : 'not-ready'}`;
          badge.textContent = occupant.ready ? 'READY ✓' : 'Waiting';

          box.appendChild(nameSpan);
          box.appendChild(badge);
        } else {
          const emptySpan = document.createElement('span');
          emptySpan.className = 'slot-empty-text';
          emptySpan.textContent = `+ Join Team ${teamKey}`;
          box.appendChild(emptySpan);

          box.addEventListener('click', () => {
            if (!chosenName) return;
            joinErrorEl.textContent = '';
            socket.emit('joinRoom', { roomId, name: chosenName, team: teamKey, slotIndex: i, element: chosenElement, style: chosenStyle });
          });
        }
        container.appendChild(box);
      }
    };

    if (slots) {
      renderTeamColumn(slotsAEl, 'A', slots.A);
      renderTeamColumn(slotsBEl, 'B', slots.B);
    }

    // Update Ready button state
    const myPlayer = state.myId && state.players[state.myId];
    if (state.joined && myPlayer) {
      state.myReady = !!myPlayer.ready;
      btnReady.disabled = false;
      btnReady.classList.toggle('is-ready', state.myReady);
      btnReady.textContent = state.myReady ? 'READY ✓ (Cancel)' : 'Click READY';
    } else if (state.joined) {
      btnReady.disabled = false;
    }

    // Only the room creator (host) sees the Start Match button
    const isHost = Boolean(hostId && hostId === socket.id);
    if (isHost) {
      btnStartMatch.classList.remove('hidden');
      btnStartMatch.disabled = !canStart;
      btnStartMatch.textContent = canStart ? 'Start Match →' : 'Waiting for Ready...';
      hostHintEl.textContent = canStart
        ? 'Ready! Click Start Match to begin (solo testing enabled).'
        : 'You are the room host. All players must be Ready (1+ player for solo testing).';
    } else {
      btnStartMatch.classList.add('hidden');
      hostHintEl.textContent = canStart
        ? 'Everyone is ready! Waiting for the room host to start...'
        : '';
    }

    // Lock bottom sheet map tabs once match countdown/intro/play starts
    const tabsLocked = phase !== 'lobby';
    document.querySelectorAll('.sheet-tab[data-map]').forEach((tab) => {
      tab.style.cursor = tabsLocked ? 'not-allowed' : 'pointer';
      tab.style.opacity = tabsLocked && !tab.classList.contains('active') ? '0.55' : '1';
      tab.title = tabsLocked ? 'Map locked during match' : '';
    });

    // Update 5-second countdown bar
    if (phase === 'countdown' && countdown > 0) {
      countdownBar.classList.remove('hidden');
      countdownNum.textContent = countdown;
    } else {
      countdownBar.classList.add('hidden');
    }
  }

  function syncRoomState(roomState) {
    state.players = roomState.players || {};
    state.roundOver = !!roomState.roundOver;
    state.phase = roomState.phase || 'lobby';
    if (!state.bossMode) setFormula(roomState.formula || '=READY()');
    setRound(roomState.round || 1);
    setScores(roomState.scores);
    renderLobbySlots(
      roomState.slots,
      roomState.teamCounts,
      roomState.phase,
      roomState.countdown,
      roomState.hostId,
      roomState.canStart
    );
    updateHud();
  }

  socket.on('lobbyUpdate', ({ roomId: rId, hostId, canStart, slots, teamCounts, phase, countdown }) => {
    if (rId === roomId) {
      renderLobbySlots(slots, teamCounts, phase, countdown, hostId, canStart);
    }
  });

  socket.on('teamFull', ({ team, teamCounts }) => {
    joinErrorEl.textContent = `Team ${team} is full (4/4). Choose another box.`;
    if (teamCounts) {
      teamACountEl.textContent = `${teamCounts.A} / 4`;
      teamBCountEl.textContent = `${teamCounts.B} / 4`;
    }
  });

  socket.on('init', ({ id, name, team, element, style, roomState }) => {
    state.joined = true;
    state.myId = id;
    state.myName = name;
    state.myTeam = team;
    state.myElement = element || chosenElement || 'fire';
    state.myStyle = style || chosenStyle || 'striker';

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

    // If joining an already active match, hide modal right away
    if (roomState.phase === 'playing') {
      joinModal.classList.add('hidden');
    }
  });

  socket.on('roomUpdate', syncRoomState);

  // Fighter Entry Animation (2.2s sprint-in from left/right edges with special emotes!)
  socket.on('matchIntro', (roomState) => {
    joinModal.classList.add('hidden');
    state.introProgress = 0;
    syncRoomState(roomState);
    const p = roomState.players[state.myId];
    if (p) {
      state.me.x = p.x;
      state.me.y = p.y;
      state.me.vx = 0;
      state.me.vy = 0;
      state.me.hp = p.hp;
      state.me.power = 0;
      state.me.facing = p.facing;
    }
  });

  // Live combat unlocked!
  socket.on('matchStart', (roomState) => {
    joinModal.classList.add('hidden');
    syncRoomState(roomState);
    if (!state.bossMode) {
      showBanner('FIGHT!');
      setTimeout(() => hideBanner(), 800);
    }
  });

  socket.on('opponentState', (oppState) => {
    if (state.players[oppState.id]) {
      Object.assign(state.players[oppState.id], oppState);
    }
  });

  socket.on('hitApplied', ({ attackerId, targetId, damage, kx, ky, slipMs, knockdownMs, slowMs, targetHp, formula }) => {
    if (!state.bossMode) setFormula(formula);
    if (state.players[targetId]) {
      state.players[targetId].hp = targetHp;
      if (slipMs) state.players[targetId].slippingUntil = performance.now() + slipMs;
      if (knockdownMs) state.players[targetId].knockdownUntil = performance.now() + knockdownMs;
      if (slowMs) state.players[targetId].webbedUntil = performance.now() + slowMs;
    }
    if (targetId === state.myId) {
      state.me.hp = targetHp;
      if (performance.now() >= (state.me.invulnUntil || 0)) {
        state.me.vx += kx || 0;
        state.me.vy += ky || 0;
      }
      state.me.web = null;
      if (slipMs) {
        state.me.slippingUntil = performance.now() + slipMs;
        sfx.playSlip();
      }
      if (knockdownMs) state.me.knockdownUntil = performance.now() + knockdownMs;
      if (slowMs) state.me.webbedUntil = performance.now() + slowMs;
      state.screenShake = Math.max(state.screenShake, damage >= 14 ? 8 : 4);
      sfx.playHit(damage >= 14);
    }
    if (attackerId === state.myId) {
      state.screenShake = Math.max(state.screenShake, 3);
      sfx.playPunch();
    }
    const t = targetId === state.myId ? state.me : state.players[targetId];
    if (t && !document.hidden) {
      t.hitFlash = 0.16;
      state.hitEffects.push({ x: t.x, y: t.y, text: `-${damage}`, life: 0.65, color: '#d93025' });
    }
    updateHud();
  });

  socket.on('opponentWebShot', (proj) => {
    if (document.hidden) return;
    state.webProjectiles.push({ ...proj, fromMe: false });
    sfx.playShoot(proj.element || 'fire');
  });

  socket.on('webbed', ({ attackerId, targetId, element, damage, kx, ky, targetHp, durationMs, formula }) => {
    if (!state.bossMode) setFormula(formula);
    if (state.players[targetId]) state.players[targetId].hp = targetHp;
    if (targetId === state.myId) {
      state.me.hp = targetHp;
      if (durationMs > 0) {
        state.me.webbedUntil = performance.now() + durationMs;
        state.me.vx *= 0.4;
      }
      if (kx) state.me.vx += kx;
      if (ky) state.me.vy += ky;
    }
    const t = targetId === state.myId ? state.me : state.players[targetId];
    if (t && !document.hidden) {
      const av = getAvatar(element);
      state.hitEffects.push({ x: t.x, y: t.y, text: `-${damage}`, life: 0.7, color: av.colors.primary || '#1a73e8' });
    }
    updateHud();
  });

  socket.on('rockWallSpawned', ({ wall, formula }) => {
    if (!state.bossMode && formula) setFormula(formula);
    state.rockWalls.push(wall);
    if (document.hidden) return;
    // Dirt eruption burst particles
    for (let i = 0; i < 8; i++) {
      state.particles.push({
        x: wall.x + Math.random() * wall.w,
        y: wall.y + wall.h,
        vx: (Math.random() - 0.5) * 110,
        vy: -60 - Math.random() * 90,
        r: 2.5 + Math.random() * 2,
        color: '#78716c',
        life: 0.35,
        maxLife: 0.35
      });
    }
  });

  socket.on('cycloneSpawned', ({ cyclone, formula }) => {
    if (!state.bossMode && formula) setFormula(formula);
    if (document.hidden) return;
    state.cyclones.push({ ...cyclone, hitIds: new Set() });
  });

  socket.on('playerSpun', ({ attackerId, targetId, damage, targetHp, durationMs, formula }) => {
    if (!state.bossMode && formula) setFormula(formula);
    const now = performance.now();
    if (state.players[targetId]) {
      state.players[targetId].hp = targetHp;
      state.players[targetId].spunUntil = now + durationMs;
    }
    if (targetId === state.myId) {
      state.me.hp = targetHp;
      state.me.spunUntil = now + durationMs;
      state.me.vy = -180;
      if (!document.hidden) state.screenShake = Math.max(state.screenShake, 6);
    }
    const t = targetId === state.myId ? state.me : state.players[targetId];
    if (t && !document.hidden) {
      state.hitEffects.push({ x: t.x, y: t.y, text: `🌀 SPIN 3s! -${damage}`, life: 0.9, color: '#0d9488' });
    }
    updateHud();
  });

  socket.on('lavaBallSpawned', ({ ball, formula }) => {
    if (!state.bossMode && formula) setFormula(formula);
    if (document.hidden) return;
    state.lavaBalls.push(ball);
  });

  socket.on('rainZoneSpawned', ({ zone, formula }) => {
    if (!state.bossMode && formula) setFormula(formula);
    if (document.hidden) return;
    state.rainZones.push({ ...zone, lastTick: 0 });
  });

  socket.on('elementalFx', ({ type, x, y, color, formula }) => {
    if (!state.bossMode && formula) setFormula(formula);
    if (document.hidden) return;
    state.elementalFx.push({ type, x, y, color, life: 0.45, maxLife: 0.45 });
  });

  socket.on('healed', ({ targetId, amount, targetHp }) => {
    if (state.players[targetId]) state.players[targetId].hp = targetHp;
    if (targetId === state.myId) {
      state.me.hp = targetHp;
    }
    const t = targetId === state.myId ? state.me : state.players[targetId];
    if (t && !document.hidden) {
      state.hitEffects.push({ x: t.x, y: t.y, text: `+${amount}`, life: 0.7, color: '#16a34a' });
      if (targetId === state.myId) sfx.playHeal();
    }
    updateHud();
  });

  // When returning to a backgrounded tab, drop stale visuals and snap directly to latest server state
  socket.on('fullSync', (roomState) => {
    state.webProjectiles = [];
    state.hitEffects = [];
    state.elementalFx = [];
    state.particles = [];
    state.lavaBalls = [];
    state.lavaPools = [];
    state.rainZones = [];
    state.cyclones = [];
    state.screenShake = 0;
    state.rockWalls = roomState.rockWalls || [];
    syncRoomState(roomState);
    const p = state.players[state.myId];
    if (p) {
      state.me.hp = p.hp;
    }
    updateHud();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && state.joined) {
      socket.emit('requestSync');
    }
  });

  socket.on('mapChanged', ({ mapId, formula }) => {
    state.mapId = mapId || 'sheet1';
    if (!state.bossMode && formula) setFormula(formula);
    document.querySelectorAll('.sheet-tab[data-map]').forEach((tab) => {
      tab.classList.toggle('active', tab.dataset.map === state.mapId);
    });
  });

  socket.on('cellPickupSpawned', ({ pickup }) => {
    if (pickup) state.cellPickups.push(pickup);
  });

  socket.on('cellPickupClaimed', ({ pickupId, playerId, type, formula }) => {
    state.cellPickups = state.cellPickups.filter(cp => cp.id !== pickupId);
    if (!state.bossMode && formula) setFormula(formula);
    sfx.playPickup(type);
    if (type === 'speed' && playerId === state.myId) {
      state.me.speedBoostUntil = performance.now() + 6000;
      state.hitEffects.push({ x: state.me.x, y: state.me.y, text: 'SPEED x2!', life: 0.9, color: '#2563eb' });
    } else if (type === 'freeze' && playerId !== state.myId) {
      const claimer = state.players[playerId];
      if (claimer && claimer.team !== state.myTeam && Math.hypot(claimer.x - state.me.x, claimer.y - state.me.y) < 260) {
        state.me.frozenUntil = performance.now() + 2200;
        state.hitEffects.push({ x: state.me.x, y: state.me.y, text: 'FROZEN!', life: 0.9, color: '#0891b2' });
      }
    }
  });

  socket.on('comboSpawned', ({ combo, formula }) => {
    if (!state.bossMode && formula) setFormula(formula);
    if (combo) {
      state.combos.push({ ...combo, lastTick: 0 });
      sfx.playCombo(combo.type);
    }
  });

  socket.on('suddenDeathUpdate', ({ level, formula }) => {
    state.suddenDeathLevel = level || 0;
    if (!state.bossMode && formula) setFormula(formula);
    state.screenShake = Math.max(state.screenShake, 7);
  });

  socket.on('roundsChanged', ({ maxRounds, formula }) => {
    if (!state.bossMode && formula) setFormula(formula);
    document.querySelectorAll('#rounds-picker [data-rounds]').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.rounds) === Number(maxRounds));
    });
  });

  socket.on('matchEndedToLobby', (roomState) => {
    state.roundOver = false;
    state.phase = 'lobby';
    state.rockWalls = [];
    state.cyclones = [];
    state.lavaBalls = [];
    state.lavaPools = [];
    state.rainZones = [];
    state.cellPickups = [];
    state.combos = [];
    state.suddenDeathLevel = 0;
    hideBanner();
    if (typeof window.hideMatchStatsModal === 'function') {
      window.hideMatchStatsModal();
    }
    syncRoomState(roomState);
    if (joinModal) joinModal.classList.remove('hidden');
    if (stepLobby) stepLobby.classList.remove('hidden');
    updateHud();
  });

  socket.on('roundEnd', ({ winnerTeam, scores, formula, matchStats, matchOver, maxRounds }) => {
    state.roundOver = true;
    state.matchStats = matchStats || [];
    sfx.playKO();
    sfx.playRoundWin(Boolean(matchOver));
    if (!state.bossMode) {
      setFormula(formula);
      showBanner(matchOver ? `🏆 TEAM ${winnerTeam} WINS THE MATCH!` : `TEAM ${winnerTeam} WINS THE ROUND!`);
      if (typeof window.showMatchStatsModal === 'function') {
        window.showMatchStatsModal(winnerTeam, state.matchStats, matchOver, maxRounds);
      }
    }
    setScores(scores);
  });

  socket.on('roundStart', (roomState) => {
    state.roundOver = false;
    state.rockWalls = [];
    state.cyclones = [];
    state.lavaBalls = [];
    state.lavaPools = [];
    state.rainZones = [];
    state.cellPickups = roomState.cellPickups || [];
    state.combos = [];
    state.suddenDeathLevel = roomState.suddenDeathLevel || 0;
    state.elementalFx = [];
    hideBanner();
    if (typeof window.hideMatchStatsModal === 'function') {
      window.hideMatchStatsModal();
    }
    syncRoomState(roomState);
    const p = state.players[state.myId];
    if (p) {
      state.me.x = p.x;
      state.me.y = p.y;
      state.me.vx = 0;
      state.me.vy = 0;
      state.me.hp = p.hp;
      state.me.power = 0;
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
    emitWebShotHit: (payload) => socket.emit('webShotHit', payload),
    emitElementalSkill: (payload) => socket.emit('elementalSkill', payload),
    emitCycloneHit: (targetId) => socket.emit('cycloneHit', { targetId }),
    emitLavaBurnHit: (targetId) => socket.emit('lavaBurnHit', { targetId }),
    emitRainSlipHit: (targetId, slipDir) => socket.emit('rainSlipHit', { targetId, slipDir }),
    emitSelfHeal: (amount) => socket.emit('selfHeal', { amount }),
    emitSelectMap: (mapId) => socket.emit('selectMap', { mapId }),
    emitSelectRounds: (maxRounds) => socket.emit('selectRounds', { maxRounds }),
    emitClaimCellPickup: (pickupId) => socket.emit('claimCellPickup', { pickupId }),
    emitElementalCombo: (payload) => socket.emit('elementalCombo', payload),
    emitComboHit: (targetId, type) => socket.emit('comboHit', { targetId, type }),
    emitSuddenDeathHit: () => socket.emit('suddenDeathHit')
  };
}
