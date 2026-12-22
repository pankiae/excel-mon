const {
  MAX_HP,
  MAX_PER_TEAM,
  sanitizeElement,
  sanitizeStyle,
  sanitizeMap,
  getOrCreateRoom,
  getRoom,
  getAllRooms,
  deleteRoom,
  getTeamSlots,
  getTeamCounts,
  findAvailableSlot,
  getSpawnForTeam,
  createPlayer,
  canStartMatch,
  getPublicRoomState,
  resetPlayersForNextRound,
  resetRoomToLobby
} = require('./roomManager');

function recordCombatStats(attacker, target, dmg, isShot = false) {
  if (attacker && attacker.stats) {
    attacker.stats.damageDealt += dmg;
    if (isShot) attacker.stats.shotsHit += 1;
    if (target && target.hp <= 0) attacker.stats.kos += 1;
  }
}

function buildMatchStats(room) {
  const rows = Object.values(room.players).map(p => {
    const s = p.stats || { damageDealt: 0, kos: 0, shotsFired: 0, shotsHit: 0, pickups: 0 };
    const acc = s.shotsFired > 0 ? Math.round((s.shotsHit / s.shotsFired) * 100) : 0;
    return {
      id: p.id,
      name: p.name,
      team: p.team,
      element: p.element,
      style: p.style,
      damageDealt: Math.round(s.damageDealt),
      kos: s.kos,
      accuracy: acc,
      pickups: s.pickups
    };
  });
  rows.sort((a, b) => b.damageDealt - a.damageDealt || b.kos - a.kos);
  if (rows.length > 0 && rows[0].damageDealt > 0) {
    rows[0].mvp = true;
  }
  return rows;
}

const CELL_PICKUP_TYPES = [
  { type: 'heal', label: '=SUM(+25)', color: '#16a34a' },
  { type: 'speed', label: '=SPEED()*2', color: '#2563eb' },
  { type: 'freeze', label: '=FREEZE()', color: '#0891b2' },
  { type: 'hazard', label: '#REF!', color: '#dc2626' }
];

function broadcastLobby(io, roomId) {
  const room = getRoom(roomId);
  io.emit('lobbyUpdate', {
    roomId,
    hostId: room ? room.hostId : null,
    canStart: room ? canStartMatch(room) : false,
    phase: room ? room.phase : 'lobby',
    maxRounds: room ? (room.maxRounds || 3) : 3,
    countdown: room ? room.countdown : 0,
    teamCounts: room ? getTeamCounts(room) : { A: 0, B: 0 },
    slots: room ? getTeamSlots(room) : { A: [null, null, null, null], B: [null, null, null, null] },
    maxPerTeam: MAX_PER_TEAM
  });
}

function cancelCountdown(io, room) {
  if (room.countdownTimer) {
    clearInterval(room.countdownTimer);
    room.countdownTimer = null;
  }
  if (room.phase === 'countdown') {
    room.phase = 'lobby';
    room.countdown = 0;
    broadcastLobby(io, room.id);
  }
}

function startCountdown(io, room) {
  if (!canStartMatch(room)) return;

  room.phase = 'countdown';
  room.countdown = 5;
  room.formula = '=COUNTDOWN(5)';
  broadcastLobby(io, room.id);

  room.countdownTimer = setInterval(() => {
    if (!getRoom(room.id)) {
      clearInterval(room.countdownTimer);
      return;
    }

    room.countdown -= 1;
    if (room.countdown > 0) {
      room.formula = `=COUNTDOWN(${room.countdown})`;
      broadcastLobby(io, room.id);
    } else {
      clearInterval(room.countdownTimer);
      room.countdownTimer = null;
      startMatchIntro(io, room);
    }
  }, 1000);
}

function startMatchIntro(io, room) {
  room.phase = 'intro';
  room.formula = '=ENTRY("FIGHTERS ENTERING ARENA...")';

  // Reset everyone to their spawns before entry animation
  for (const p of Object.values(room.players)) {
    const spawn = getSpawnForTeam(p.team, p.slotIndex);
    p.x = spawn.x;
    p.y = spawn.y;
    p.vx = 0;
    p.vy = 0;
    p.facing = spawn.facing;
    p.hp = 100;
    p.web = null;
  }

  io.to(room.id).emit('matchIntro', getPublicRoomState(room));
  broadcastLobby(io, room.id);

  // After 2.2s dramatic fighter entry, unlock live combat
  setTimeout(() => {
    if (!getRoom(room.id)) return;
    room.phase = 'playing';
    room.roundStartedAt = Date.now();
    room.suddenDeathLevel = 0;
    room.cellPickups = [];
    room.lastPickupAt = Date.now();
    room.formula = `=FIGHT(TeamA, TeamB) // Round ${room.round}`;
    io.to(room.id).emit('matchStart', getPublicRoomState(room));
    broadcastLobby(io, room.id);
  }, 2200);
}

function checkTeamElimination(io, room) {
  if (room.roundOver || room.phase !== 'playing') return;
  const players = Object.values(room.players);
  const teamA = players.filter(p => p.team === 'A');
  const teamB = players.filter(p => p.team === 'B');

  if (teamA.length === 0 || teamB.length === 0) return;

  const aliveA = teamA.some(p => p.hp > 0);
  const aliveB = teamB.some(p => p.hp > 0);

  if (!aliveA) {
    finishRound(io, room, 'B', `=KO("Team B WINS ROUND ${room.round}")`);
  } else if (!aliveB) {
    finishRound(io, room, 'A', `=KO("Team A WINS ROUND ${room.round}")`);
  }
}

function finishRound(io, room, winnerTeam, formulaText) {
  room.roundOver = true;
  room.scores[winnerTeam] = (room.scores[winnerTeam] || 0) + 1;
  const maxRounds = room.maxRounds || 3;
  const winsNeeded = Math.ceil(maxRounds / 2);
  const matchOver = room.scores[winnerTeam] >= winsNeeded;
  room.formula = matchOver
    ? `=CHAMPION("Team ${winnerTeam} WINS BEST OF ${maxRounds}!")`
    : formulaText;

  io.to(room.id).emit('roundEnd', {
    winnerTeam,
    scores: room.scores,
    round: room.round,
    maxRounds,
    matchOver,
    formula: room.formula,
    matchStats: buildMatchStats(room)
  });

  setTimeout(() => {
    if (!getRoom(room.id)) return;
    if (matchOver) {
      resetRoomToLobby(room);
      io.to(room.id).emit('matchEndedToLobby', getPublicRoomState(room));
      broadcastLobby(io, room.id);
    } else {
      resetPlayersForNextRound(room);
      io.to(room.id).emit('roundStart', getPublicRoomState(room));
    }
  }, matchOver ? 5000 : 4500);
}

function registerSocketHandlers(io) {
  // Out-of-combat auto-healing loop: +8 HP/sec (same rate as crossbow damage) after 3s without being hit
  const HEAL_DELAY_MS = 3000;
  const HEAL_PER_SEC = 8;

  setInterval(() => {
    const now = Date.now();
    for (const room of getAllRooms()) {
      if (room.phase !== 'playing' || room.roundOver) continue;
      for (const p of Object.values(room.players)) {
        if (p.hp > 0 && p.hp < MAX_HP && now - (p.lastHitAt || 0) >= HEAL_DELAY_MS) {
          const prevHp = p.hp;
          p.hp = Math.min(MAX_HP, p.hp + HEAL_PER_SEC);
          const amount = p.hp - prevHp;
          if (amount > 0) {
            io.to(room.id).emit('healed', {
              targetId: p.id,
              amount,
              targetHp: p.hp
            });
          }
        }
      }

      // Interactive Cell Hazards & Power-Ups (spawn every 7s, max 3 active)
      if (!room.cellPickups) room.cellPickups = [];
      room.cellPickups = room.cellPickups.filter(cp => cp.expiresAt > now);
      if (room.cellPickups.length < 3 && now - (room.lastPickupAt || 0) >= 7000) {
        room.lastPickupAt = now;
        const tpl = CELL_PICKUP_TYPES[Math.floor(Math.random() * CELL_PICKUP_TYPES.length)];
        const sd = room.suddenDeathLevel || 0;
        const minC = Math.min(8, sd + 1);
        const maxC = Math.max(minC + 1, 18 - sd);
        const c = minC + Math.floor(Math.random() * (maxC - minC + 1));
        const maxR = Math.max(4, 25 - sd);
        const r = 3 + Math.floor(Math.random() * (maxR - 3));
        const pickup = {
          id: `cell-${now}-${Math.random().toString(36).slice(2, 6)}`,
          c,
          r,
          type: tpl.type,
          label: tpl.label,
          color: tpl.color,
          expiresAt: now + 18000
        };
        room.cellPickups.push(pickup);
        io.to(room.id).emit('cellPickupSpawned', { pickup });
      }

      // Sudden Death: after 45s, shrink outer columns & raise #N/A error rows every 5s (up to level 6)
      if (room.roundStartedAt && now - room.roundStartedAt >= 45000) {
        const targetLevel = Math.min(6, 1 + Math.floor((now - room.roundStartedAt - 45000) / 5000));
        if (targetLevel > (room.suddenDeathLevel || 0)) {
          room.suddenDeathLevel = targetLevel;
          room.formula = `=SUDDEN_DEATH("Level ${targetLevel}: #N/A ZONE EXPANDING!")`;
          io.to(room.id).emit('suddenDeathUpdate', {
            level: targetLevel,
            formula: room.formula
          });
        }
      }
    }
  }, 1000);

  io.on('connection', (socket) => {
    let currentRoomId = null;

    socket.on('createRoom', ({ roomId }) => {
      const cleanRoom = String(roomId || '').trim().slice(0, 20);
      if (!cleanRoom) {
        socket.emit('roomError', { message: 'Please enter a room name.' });
        return;
      }
      if (getRoom(cleanRoom)) {
        socket.emit('roomError', { message: `Room "${cleanRoom}" already exists. Try Join Room instead.` });
        return;
      }
      const room = getOrCreateRoom(cleanRoom, socket.id);
      socket.emit('roomReady', {
        roomId: cleanRoom,
        hostId: room.hostId,
        canStart: canStartMatch(room),
        phase: room.phase,
        countdown: room.countdown,
        teamCounts: getTeamCounts(room),
        slots: getTeamSlots(room),
        maxPerTeam: MAX_PER_TEAM
      });
    });

    socket.on('checkJoinRoom', ({ roomId }) => {
      const cleanRoom = String(roomId || '').trim().slice(0, 20);
      if (!cleanRoom) {
        socket.emit('roomError', { message: 'Please enter a room name to join.' });
        return;
      }
      const room = getRoom(cleanRoom);
      if (!room) {
        socket.emit('roomError', { message: `Room "${cleanRoom}" not found. Check the name or Create Room.` });
        return;
      }
      socket.emit('roomReady', {
        roomId: cleanRoom,
        hostId: room.hostId,
        canStart: canStartMatch(room),
        phase: room.phase,
        countdown: room.countdown,
        teamCounts: getTeamCounts(room),
        slots: getTeamSlots(room),
        maxPerTeam: MAX_PER_TEAM
      });
    });

    socket.on('getLobbyInfo', ({ roomId }) => {
      const cleanRoom = (roomId || 'Sheet1').trim().slice(0, 20) || 'Sheet1';
      const room = getRoom(cleanRoom);
      socket.emit('lobbyUpdate', {
        roomId: cleanRoom,
        phase: room ? room.phase : 'lobby',
        countdown: room ? room.countdown : 0,
        teamCounts: room ? getTeamCounts(room) : { A: 0, B: 0 },
        slots: room ? getTeamSlots(room) : { A: [null, null, null, null], B: [null, null, null, null] },
        maxPerTeam: MAX_PER_TEAM
      });
    });

    socket.on('joinRoom', ({ roomId, name, team, slotIndex, element, style }) => {
      const cleanRoom = (roomId || 'Sheet1').trim().slice(0, 20) || 'Sheet1';
      const cleanName = String(name || 'Player').slice(0, 7);
      const cleanTeam = team === 'B' ? 'B' : 'A';
      const cleanElement = sanitizeElement(element);
      const cleanStyle = sanitizeStyle(style);

      const room = getOrCreateRoom(cleanRoom);

      // If switching teams/slots while already in lobby, remove old slot first
      if (room.players[socket.id]) {
        delete room.players[socket.id];
      }

      const assignedSlot = findAvailableSlot(room, cleanTeam, slotIndex);
      if (assignedSlot === -1) {
        socket.emit('teamFull', { team: cleanTeam, teamCounts: getTeamCounts(room) });
        return;
      }

      currentRoomId = cleanRoom;
      socket.join(cleanRoom);

      room.players[socket.id] = createPlayer(socket.id, cleanName, cleanTeam, assignedSlot, cleanElement, cleanStyle);

      // Joining during countdown resets countdown so new player can ready up
      if (room.phase === 'countdown') {
        cancelCountdown(io, room);
      }

      const roomState = getPublicRoomState(room);
      socket.emit('init', {
        id: socket.id,
        name: cleanName,
        team: cleanTeam,
        element: cleanElement,
        style: cleanStyle,
        slotIndex: assignedSlot,
        roomId: cleanRoom,
        roomState
      });

      io.to(cleanRoom).emit('roomUpdate', roomState);
      broadcastLobby(io, cleanRoom);
    });

    socket.on('setElement', ({ element }) => {
      const room = currentRoomId && getRoom(currentRoomId);
      const p = room && room.players[socket.id];
      if (!p || (room.phase !== 'lobby' && room.phase !== 'countdown')) return;
      p.element = sanitizeElement(element);
      io.to(currentRoomId).emit('roomUpdate', getPublicRoomState(room));
      broadcastLobby(io, currentRoomId);
    });

    socket.on('setStyle', ({ style }) => {
      const room = currentRoomId && getRoom(currentRoomId);
      const p = room && room.players[socket.id];
      if (!p || (room.phase !== 'lobby' && room.phase !== 'countdown')) return;
      p.style = sanitizeStyle(style);
      io.to(currentRoomId).emit('roomUpdate', getPublicRoomState(room));
      broadcastLobby(io, currentRoomId);
    });

    socket.on('toggleReady', () => {
      const room = currentRoomId && getRoom(currentRoomId);
      const p = room && room.players[socket.id];
      if (!p || (room.phase !== 'lobby' && room.phase !== 'countdown')) return;

      p.ready = !p.ready;
      if (!p.ready && room.phase === 'countdown') {
        cancelCountdown(io, room);
      }
      io.to(currentRoomId).emit('roomUpdate', getPublicRoomState(room));
      broadcastLobby(io, currentRoomId);
    });

    socket.on('startMatch', () => {
      const room = currentRoomId && getRoom(currentRoomId);
      if (!room) return;
      if (room.hostId !== socket.id) return; // Only the room creator can start
      if (!canStartMatch(room)) return;      // Only after everyone is ready
      startCountdown(io, room);
    });

    socket.on('playerState', (state) => {
      const room = currentRoomId && getRoom(currentRoomId);
      const p = room && room.players[socket.id];
      if (!p || p.hp <= 0 || room.phase !== 'playing') return;

      Object.assign(p, {
        x: state.x,
        y: state.y,
        vx: state.vx,
        vy: state.vy,
        facing: state.facing,
        web: state.web,
        wallCling: state.wallCling,
        attacking: state.attacking,
        comboStep: state.comboStep || 0,
        bowPull: state.bowPull || 0,
        bowRelease: state.bowRelease || 0,
        reloadProgress: state.reloadProgress ?? 1
      });

      socket.to(currentRoomId).emit('opponentState', {
        id: socket.id,
        x: p.x,
        y: p.y,
        vx: p.vx,
        vy: p.vy,
        facing: p.facing,
        web: p.web,
        wallCling: p.wallCling,
        attacking: p.attacking,
        comboStep: p.comboStep,
        bowPull: p.bowPull,
        bowRelease: p.bowRelease,
        reloadProgress: p.reloadProgress
      });
    });

    socket.on('meleeHit', ({ targetId, damage, kx, ky, isSwingKick }) => {
      const room = currentRoomId && getRoom(currentRoomId);
      if (!room || room.roundOver || room.phase !== 'playing') return;

      const attacker = room.players[socket.id];
      const target = room.players[targetId];
      if (!attacker || !target || attacker.hp <= 0 || target.hp <= 0) return;
      if (attacker.team === target.team) return;

      let dmg = Math.min(25, Math.max(5, Math.round(damage)));
      if (target.style === 'sentinel') dmg = Math.max(4, Math.round(dmg * 0.8));
      target.hp = Math.max(0, target.hp - dmg);
      target.lastHitAt = Date.now();
      recordCombatStats(attacker, target, dmg, false);

      const fnName = isSwingKick ? 'SWING_KICK' : 'PUNCH';
      room.formula = `=${fnName}("${attacker.name}", "${target.name}", -${dmg})`;

      io.to(currentRoomId).emit('hitApplied', {
        attackerId: socket.id,
        targetId,
        damage: dmg,
        kx,
        ky,
        targetHp: target.hp,
        formula: room.formula
      });

      if (target.hp <= 0) {
        checkTeamElimination(io, room);
      }
    });

    socket.on('fireWebShot', (proj) => {
      const room = currentRoomId && getRoom(currentRoomId);
      const p = room && room.players[socket.id];
      if (!p || p.hp <= 0 || room.phase !== 'playing') return;
      if (p.stats) p.stats.shotsFired += 1;
      socket.to(currentRoomId).emit('opponentWebShot', {
        ownerId: socket.id,
        team: p.team,
        element: p.element || 'fire',
        ...proj
      });
    });

    socket.on('webShotHit', ({ targetId, element, kx, ky }) => {
      const room = currentRoomId && getRoom(currentRoomId);
      if (!room || room.roundOver || room.phase !== 'playing') return;

      const attacker = room.players[socket.id];
      const target = room.players[targetId];
      if (!attacker || !target || attacker.hp <= 0 || target.hp <= 0) return;
      if (attacker.team === target.team) return;

      const el = sanitizeElement(element || attacker.element);
      const dmgMap = { fire: 12, water: 9, earth: 14, air: 8 };
      const fnMap = { fire: 'FIREBALL', water: 'WATER_STREAM', earth: 'BOULDER', air: 'WIND_BLADE' };
      const slowMap = { fire: 0, water: 650, earth: 250, air: 0 };

      let dmg = dmgMap[el] || 8;
      if (target.style === 'sentinel') dmg = Math.max(4, Math.round(dmg * 0.8));
      target.hp = Math.max(0, target.hp - dmg);
      target.lastHitAt = Date.now();
      recordCombatStats(attacker, target, dmg, true);
      room.formula = `=${fnMap[el]}("${attacker.name}", "${target.name}", -${dmg})`;

      io.to(currentRoomId).emit('webbed', {
        attackerId: socket.id,
        targetId,
        element: el,
        damage: dmg,
        kx: typeof kx === 'number' ? kx : 0,
        ky: typeof ky === 'number' ? ky : 0,
        targetHp: target.hp,
        durationMs: slowMap[el] || 0,
        formula: room.formula
      });

      if (target.hp <= 0) {
        checkTeamElimination(io, room);
      }
    });

    socket.on('elementalSkill', ({ element, x, y, targetY, vx, vy, life, wall }) => {
      const room = currentRoomId && getRoom(currentRoomId);
      if (!room || room.roundOver || room.phase !== 'playing') return;
      const caster = room.players[socket.id];
      if (!caster || caster.hp <= 0) return;

      const el = sanitizeElement(element || caster.element);

      if (el === 'fire') {
        // Drop a Fire Molotov straight onto the cursor and split into a burning pool
        room.formula = `=FIRE_MOLOTOV("${caster.name}")`;
        io.to(currentRoomId).emit('lavaBallSpawned', {
          ball: {
            id: `lava-${socket.id}-${Date.now()}`,
            ownerId: socket.id,
            team: caster.team,
            x,
            y,
            targetY: typeof targetY === 'number' ? targetY : y + 140,
            vx: 0,
            vy: vy || 920,
            life: Math.max(0.15, Math.min(1.2, typeof life === 'number' ? life : 0.7))
          },
          formula: room.formula
        });
      } else if (el === 'water') {
        // Pour rain & slippery water puddle at cursor for 10s
        const now = Date.now();
        room.formula = `=RAIN_STORM("${caster.name}")`;
        io.to(currentRoomId).emit('rainZoneSpawned', {
          zone: {
            id: `rain-${socket.id}-${now}`,
            ownerId: socket.id,
            team: caster.team,
            x,
            y,
            r: 60,
            expiresAt: now + 10000
          },
          formula: room.formula
        });
      } else if (el === 'earth' && wall) {
        const now = Date.now();
        const wallObj = {
          id: `${socket.id}-${now}`,
          ownerId: socket.id,
          team: caster.team,
          x: wall.x,
          y: wall.y,
          w: wall.w,
          h: wall.h,
          spawnedAt: now,
          expiresAt: now + 5000
        };
        room.rockWalls.push(wallObj);
        room.formula = `=MOUNTAIN_ROCK("${caster.name}")`;
        io.to(currentRoomId).emit('rockWallSpawned', { wall: wallObj, formula: room.formula });
      } else if (el === 'air') {
        // Launch a ~1cm diameter Cyclone that spins enemies for 3s
        const now = Date.now();
        room.formula = `=CYCLONE("${caster.name}")`;
        io.to(currentRoomId).emit('cycloneSpawned', {
          cyclone: {
            id: `cyc-${socket.id}-${now}`,
            ownerId: socket.id,
            team: caster.team,
            x,
            y,
            vx: vx || 0,
            vy: vy || 0,
            r: 60,
            expiresAt: now + 3500
          },
          formula: room.formula
        });
      }
    });

    socket.on('cycloneHit', ({ targetId }) => {
      const room = currentRoomId && getRoom(currentRoomId);
      if (!room || room.roundOver || room.phase !== 'playing') return;
      const attacker = room.players[socket.id];
      const target = room.players[targetId];
      if (!attacker || !target || attacker.hp <= 0 || target.hp <= 0) return;
      if (attacker.team === target.team) return;

      const dmg = 6;
      target.hp = Math.max(0, target.hp - dmg);
      target.lastHitAt = Date.now();
      room.formula = `=CYCLONE_SPIN("${attacker.name}", "${target.name}", 3s)`;
      io.to(currentRoomId).emit('playerSpun', {
        attackerId: socket.id,
        targetId,
        damage: dmg,
        targetHp: target.hp,
        durationMs: 3000,
        formula: room.formula
      });
      if (target.hp <= 0) checkTeamElimination(io, room);
    });

    socket.on('lavaBurnHit', ({ targetId }) => {
      const room = currentRoomId && getRoom(currentRoomId);
      if (!room || room.roundOver || room.phase !== 'playing') return;
      const attacker = room.players[socket.id];
      const target = room.players[targetId];
      if (!attacker || !target || attacker.hp <= 0 || target.hp <= 0) return;
      if (attacker.team === target.team) return;

      const dmg = 3;
      target.hp = Math.max(0, target.hp - dmg);
      target.lastHitAt = Date.now();
      room.formula = `=LAVA_BURN("${attacker.name}", "${target.name}", -${dmg})`;
      io.to(currentRoomId).emit('hitApplied', {
        attackerId: socket.id,
        targetId,
        damage: dmg,
        kx: 0,
        ky: 0,
        targetHp: target.hp,
        formula: room.formula
      });
      if (target.hp <= 0) checkTeamElimination(io, room);
    });

    socket.on('rainSlipHit', ({ targetId, slipDir }) => {
      const room = currentRoomId && getRoom(currentRoomId);
      if (!room || room.roundOver || room.phase !== 'playing') return;
      const attacker = room.players[socket.id];
      const target = room.players[targetId];
      if (!attacker || !target || attacker.hp <= 0 || target.hp <= 0) return;
      if (attacker.team === target.team) return;

      const dmg = 5;
      target.hp = Math.max(0, target.hp - dmg);
      target.lastHitAt = Date.now();
      const dir = slipDir >= 0 ? 1 : -1;
      room.formula = `=RAIN_SLIP("${attacker.name}", "${target.name}", -${dmg})`;
      io.to(currentRoomId).emit('hitApplied', {
        attackerId: socket.id,
        targetId,
        damage: dmg,
        kx: dir * 280,
        ky: -80,
        slipMs: 1400,
        knockdownMs: 1000,
        targetHp: target.hp,
        formula: room.formula
      });
      if (target.hp <= 0) checkTeamElimination(io, room);
    });

    socket.on('selfHeal', ({ amount }) => {
      const room = currentRoomId && getRoom(currentRoomId);
      if (!room || room.roundOver || room.phase !== 'playing') return;
      const p = room.players[socket.id];
      if (!p || p.hp <= 0) return;
      const healAmt = Math.min(15, Math.max(1, Math.round(amount || 10)));
      const prevHp = p.hp;
      p.hp = Math.min(MAX_HP, p.hp + healAmt);
      const gained = p.hp - prevHp;
      if (gained > 0) {
        io.to(currentRoomId).emit('healed', { targetId: socket.id, amount: gained, targetHp: p.hp });
      }
    });

    socket.on('selectMap', ({ mapId }) => {
      const room = currentRoomId && getRoom(currentRoomId);
      if (!room) return;
      if (room.phase !== 'lobby' && room.hostId !== socket.id) return;
      room.mapId = sanitizeMap(mapId);
      const mapNames = { sheet1: 'Sheet1 (Blank)', sheet2: 'Sheet2 (Merged Cells)', sheet3: 'Sheet3 (Pivot Table)' };
      room.formula = `=SHEET("${mapNames[room.mapId]}")`;
      io.to(currentRoomId).emit('mapChanged', { mapId: room.mapId, formula: room.formula });
    });

    socket.on('selectRounds', ({ maxRounds }) => {
      const room = currentRoomId && getRoom(currentRoomId);
      if (!room || room.phase !== 'lobby') return;
      room.maxRounds = maxRounds === 5 ? 5 : 3;
      room.formula = `=ROUNDS("Best of ${room.maxRounds}")`;
      io.to(currentRoomId).emit('roundsChanged', { maxRounds: room.maxRounds, formula: room.formula });
      broadcastLobby(io, currentRoomId);
    });

    socket.on('claimCellPickup', ({ pickupId }) => {
      const room = currentRoomId && getRoom(currentRoomId);
      if (!room || room.roundOver || room.phase !== 'playing') return;
      const p = room.players[socket.id];
      if (!p || p.hp <= 0 || !room.cellPickups) return;

      const idx = room.cellPickups.findIndex(cp => cp.id === pickupId);
      if (idx === -1) return;
      const [pickup] = room.cellPickups.splice(idx, 1);

      if (p.stats) p.stats.pickups += 1;

      if (pickup.type === 'heal') {
        const prevHp = p.hp;
        p.hp = Math.min(MAX_HP, p.hp + 25);
        room.formula = `=SUM("${p.name}", +${p.hp - prevHp} HP)`;
        io.to(currentRoomId).emit('healed', { targetId: socket.id, amount: p.hp - prevHp, targetHp: p.hp });
      } else if (pickup.type === 'speed') {
        room.formula = `=SPEED("${p.name}")*2`;
      } else if (pickup.type === 'freeze') {
        room.formula = `=FREEZE_PANES("${p.name}")`;
      } else if (pickup.type === 'hazard') {
        const dmg = 18;
        p.hp = Math.max(0, p.hp - dmg);
        p.lastHitAt = Date.now();
        room.formula = `#REF!("${p.name}", -${dmg})`;
        io.to(currentRoomId).emit('hitApplied', {
          attackerId: null,
          targetId: socket.id,
          damage: dmg,
          kx: (Math.random() < 0.5 ? -1 : 1) * 320,
          ky: -260,
          targetHp: p.hp,
          formula: room.formula
        });
        if (p.hp <= 0) checkTeamElimination(io, room);
      }

      io.to(currentRoomId).emit('cellPickupClaimed', {
        pickupId,
        playerId: socket.id,
        type: pickup.type,
        c: pickup.c,
        r: pickup.r,
        formula: room.formula
      });
    });

    socket.on('elementalCombo', ({ type, x, y, vx, vy }) => {
      const room = currentRoomId && getRoom(currentRoomId);
      if (!room || room.roundOver || room.phase !== 'playing') return;
      const caster = room.players[socket.id];
      if (!caster) return;
      const now = Date.now();
      const fnMap = { steam: 'STEAM_CLOUD', fire_tornado: 'FIRE_TORNADO', mud: 'MUD_TRAP' };
      const durMap = { steam: 5500, fire_tornado: 4500, mud: 6500 };
      if (!fnMap[type]) return;
      room.formula = `=${fnMap[type]}("${caster.name}")`;
      io.to(currentRoomId).emit('comboSpawned', {
        combo: {
          id: `combo-${type}-${socket.id}-${now}`,
          ownerId: socket.id,
          team: caster.team,
          type,
          x,
          y,
          vx: vx || 0,
          vy: vy || 0,
          r: type === 'fire_tornado' ? 68 : 74,
          expiresAt: now + durMap[type]
        },
        formula: room.formula
      });
    });

    socket.on('comboHit', ({ targetId, type }) => {
      const room = currentRoomId && getRoom(currentRoomId);
      if (!room || room.roundOver || room.phase !== 'playing') return;
      const attacker = room.players[socket.id];
      const target = room.players[targetId];
      if (!attacker || !target || attacker.hp <= 0 || target.hp <= 0) return;
      if (attacker.team === target.team) return;

      const dmg = type === 'fire_tornado' ? 10 : type === 'steam' ? 4 : 3;
      target.hp = Math.max(0, target.hp - dmg);
      target.lastHitAt = Date.now();
      recordCombatStats(attacker, target, dmg, false);

      room.formula = `=COMBO_${(type || 'HIT').toUpperCase()}("${attacker.name}", "${target.name}", -${dmg})`;
      io.to(currentRoomId).emit('hitApplied', {
        attackerId: socket.id,
        targetId,
        damage: dmg,
        kx: type === 'fire_tornado' ? (target.x >= attacker.x ? 1 : -1) * 320 : 0,
        ky: type === 'fire_tornado' ? -240 : -30,
        slowMs: type === 'mud' ? 1600 : 0,
        targetHp: target.hp,
        formula: room.formula
      });
      if (target.hp <= 0) checkTeamElimination(io, room);
    });

    socket.on('suddenDeathHit', () => {
      const room = currentRoomId && getRoom(currentRoomId);
      if (!room || room.roundOver || room.phase !== 'playing' || !room.suddenDeathLevel) return;
      const p = room.players[socket.id];
      if (!p || p.hp <= 0) return;
      const dmg = 8;
      p.hp = Math.max(0, p.hp - dmg);
      p.lastHitAt = Date.now();
      room.formula = `#N/A("${p.name}", -${dmg})`;
      io.to(currentRoomId).emit('hitApplied', {
        attackerId: null,
        targetId: socket.id,
        damage: dmg,
        kx: 0,
        ky: -160,
        targetHp: p.hp,
        formula: room.formula
      });
      if (p.hp <= 0) checkTeamElimination(io, room);
    });

    socket.on('requestSync', () => {
      const room = currentRoomId && getRoom(currentRoomId);
      if (!room) return;
      socket.emit('fullSync', getPublicRoomState(room));
    });

    socket.on('disconnect', () => {
      const room = currentRoomId && getRoom(currentRoomId);
      if (!room) return;

      const left = room.players[socket.id];
      delete room.players[socket.id];

      if (Object.keys(room.players).length === 0) {
        deleteRoom(currentRoomId);
        broadcastLobby(io, currentRoomId);
      } else {
        // Transfer host if the room creator left
        if (room.hostId === socket.id) {
          room.hostId = Object.keys(room.players)[0];
        }
        room.formula = `=LEFT("${left ? left.name : 'Player'}")`;
        if (room.phase === 'countdown' && !canStartMatch(room)) {
          cancelCountdown(io, room);
        }
        io.to(currentRoomId).emit('roomUpdate', getPublicRoomState(room));
        broadcastLobby(io, currentRoomId);
        checkTeamElimination(io, room);
      }
    });
  });
}

module.exports = { registerSocketHandlers };
