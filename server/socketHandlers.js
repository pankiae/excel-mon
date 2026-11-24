const {
  MAX_HP,
  MAX_PER_TEAM,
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
  resetPlayersForNextRound
} = require('./roomManager');

function broadcastLobby(io, roomId) {
  const room = getRoom(roomId);
  io.emit('lobbyUpdate', {
    roomId,
    hostId: room ? room.hostId : null,
    canStart: room ? canStartMatch(room) : false,
    phase: room ? room.phase : 'lobby',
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
  room.formula = formulaText;

  io.to(room.id).emit('roundEnd', {
    winnerTeam,
    scores: room.scores,
    round: room.round,
    formula: room.formula
  });

  setTimeout(() => {
    if (!getRoom(room.id)) return;
    resetPlayersForNextRound(room);
    io.to(room.id).emit('roundStart', getPublicRoomState(room));
  }, 2500);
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

    socket.on('joinRoom', ({ roomId, name, team, slotIndex }) => {
      const cleanRoom = (roomId || 'Sheet1').trim().slice(0, 20) || 'Sheet1';
      const cleanName = String(name || 'Player').slice(0, 7);
      const cleanTeam = team === 'B' ? 'B' : 'A';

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

      room.players[socket.id] = createPlayer(socket.id, cleanName, cleanTeam, assignedSlot);

      // Joining during countdown resets countdown so new player can ready up
      if (room.phase === 'countdown') {
        cancelCountdown(io, room);
      }

      const roomState = getPublicRoomState(room);
      socket.emit('init', {
        id: socket.id,
        name: cleanName,
        team: cleanTeam,
        slotIndex: assignedSlot,
        roomId: cleanRoom,
        roomState
      });

      io.to(cleanRoom).emit('roomUpdate', roomState);
      broadcastLobby(io, cleanRoom);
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

      const dmg = Math.min(25, Math.max(5, Math.round(damage)));
      target.hp = Math.max(0, target.hp - dmg);
      target.lastHitAt = Date.now();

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
      socket.to(currentRoomId).emit('opponentWebShot', { ownerId: socket.id, team: p.team, ...proj });
    });

    socket.on('webShotHit', ({ targetId }) => {
      const room = currentRoomId && getRoom(currentRoomId);
      if (!room || room.roundOver || room.phase !== 'playing') return;

      const attacker = room.players[socket.id];
      const target = room.players[targetId];
      if (!attacker || !target || attacker.hp <= 0 || target.hp <= 0) return;
      if (attacker.team === target.team) return;

      const dmg = 8;
      target.hp = Math.max(0, target.hp - dmg);
      target.lastHitAt = Date.now();
      room.formula = `=CROSSBOW("${attacker.name}", "${target.name}", -${dmg})`;

      io.to(currentRoomId).emit('webbed', {
        attackerId: socket.id,
        targetId,
        damage: dmg,
        targetHp: target.hp,
        durationMs: 700,
        formula: room.formula
      });

      if (target.hp <= 0) {
        checkTeamElimination(io, room);
      }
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
