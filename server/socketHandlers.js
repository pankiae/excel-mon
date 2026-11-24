const {
  MAX_HP,
  MAX_PER_TEAM,
  getOrCreateRoom,
  getRoom,
  deleteRoom,
  getTeamCounts,
  createPlayer,
  getPublicRoomState,
  resetPlayersForNextRound
} = require('./roomManager');

function checkTeamElimination(io, room) {
  if (room.roundOver) return;
  const players = Object.values(room.players);
  const teamA = players.filter(p => p.team === 'A');
  const teamB = players.filter(p => p.team === 'B');

  // Only end round when both teams have at least 1 player
  if (teamA.length === 0 || teamB.length === 0) return;

  const aliveA = teamA.some(p => p.hp > 0);
  const aliveB = teamB.some(p => p.hp > 0);

  if (!aliveA) {
    finishRound(io, room, 'B', '=KO("Team B WINS ROUND " & ' + room.round + ')');
  } else if (!aliveB) {
    finishRound(io, room, 'A', '=KO("Team A WINS ROUND " & ' + room.round + ')');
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
  io.on('connection', (socket) => {
    let currentRoomId = null;

    socket.on('getLobbyInfo', ({ roomId }) => {
      const cleanRoom = (roomId || 'Sheet1').trim().slice(0, 20) || 'Sheet1';
      const room = getRoom(cleanRoom);
      socket.emit('lobbyUpdate', {
        roomId: cleanRoom,
        teamCounts: room ? getTeamCounts(room) : { A: 0, B: 0 },
        maxPerTeam: MAX_PER_TEAM
      });
    });

    socket.on('joinRoom', ({ roomId, name, team }) => {
      const cleanRoom = (roomId || 'Sheet1').trim().slice(0, 20) || 'Sheet1';
      const cleanName = (name || 'Player').trim().slice(0, 16) || 'Player';
      const cleanTeam = team === 'B' ? 'B' : 'A';

      const room = getOrCreateRoom(cleanRoom);
      const counts = getTeamCounts(room);

      if (counts[cleanTeam] >= MAX_PER_TEAM) {
        socket.emit('teamFull', { team: cleanTeam, teamCounts: counts });
        return;
      }

      currentRoomId = cleanRoom;
      socket.join(cleanRoom);

      room.players[socket.id] = createPlayer(socket.id, cleanName, cleanTeam, counts[cleanTeam]);

      const updatedCounts = getTeamCounts(room);
      room.formula = updatedCounts.A > 0 && updatedCounts.B > 0
        ? `=FIGHT(TeamA[${updatedCounts.A}], TeamB[${updatedCounts.B}]) // Round ${room.round}`
        : `=JOINED("${cleanName}", "Team ${cleanTeam}")`;

      const roomState = getPublicRoomState(room);
      socket.emit('init', {
        id: socket.id,
        name: cleanName,
        team: cleanTeam,
        roomId: cleanRoom,
        roomState
      });

      io.to(cleanRoom).emit('roomUpdate', roomState);
      io.emit('lobbyUpdate', {
        roomId: cleanRoom,
        teamCounts: updatedCounts,
        maxPerTeam: MAX_PER_TEAM
      });
    });

    socket.on('playerState', (state) => {
      const room = currentRoomId && getRoom(currentRoomId);
      const p = room && room.players[socket.id];
      if (!p || p.hp <= 0) return;

      Object.assign(p, {
        x: state.x,
        y: state.y,
        vx: state.vx,
        vy: state.vy,
        facing: state.facing,
        web: state.web,
        wallCling: state.wallCling,
        attacking: state.attacking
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
        attacking: p.attacking
      });
    });

    socket.on('meleeHit', ({ targetId, damage, kx, ky, isSwingKick }) => {
      const room = currentRoomId && getRoom(currentRoomId);
      if (!room || room.roundOver) return;

      const attacker = room.players[socket.id];
      const target = room.players[targetId];
      if (!attacker || !target || attacker.hp <= 0 || target.hp <= 0) return;
      if (attacker.team === target.team) return; // No friendly fire

      const dmg = Math.min(25, Math.max(5, Math.round(damage)));
      target.hp = Math.max(0, target.hp - dmg);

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
      if (!p || p.hp <= 0) return;
      socket.to(currentRoomId).emit('opponentWebShot', { ownerId: socket.id, team: p.team, ...proj });
    });

    socket.on('webShotHit', ({ targetId }) => {
      const room = currentRoomId && getRoom(currentRoomId);
      if (!room || room.roundOver) return;

      const attacker = room.players[socket.id];
      const target = room.players[targetId];
      if (!attacker || !target || attacker.hp <= 0 || target.hp <= 0) return;
      if (attacker.team === target.team) return; // No friendly fire

      const dmg = 8;
      target.hp = Math.max(0, target.hp - dmg);
      room.formula = `=SHOT("${attacker.name}", "${target.name}", -${dmg})`;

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
        io.emit('lobbyUpdate', {
          roomId: currentRoomId,
          teamCounts: { A: 0, B: 0 },
          maxPerTeam: MAX_PER_TEAM
        });
      } else {
        room.formula = `=LEFT("${left ? left.name : 'Player'}")`;
        const roomState = getPublicRoomState(room);
        io.to(currentRoomId).emit('roomUpdate', roomState);
        io.emit('lobbyUpdate', {
          roomId: currentRoomId,
          teamCounts: roomState.teamCounts,
          maxPerTeam: MAX_PER_TEAM
        });
        checkTeamElimination(io, room);
      }
    });
  });
}

module.exports = { registerSocketHandlers };
