const {
  MAX_HP,
  getOrCreateRoom,
  getRoom,
  deleteRoom,
  getSlotForNewPlayer,
  getSpawnForSlot,
  createPlayer,
  getPublicRoomState,
  resetPlayersForNextRound
} = require('./roomManager');

function finishRound(io, room, winnerSlot, formulaText) {
  room.roundOver = true;
  room.scores[winnerSlot] = (room.scores[winnerSlot] || 0) + 1;
  room.formula = formulaText;

  io.to(room.id).emit('roundEnd', {
    winnerSlot,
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

    socket.on('joinRoom', ({ roomId }) => {
      const cleanRoom = (roomId || 'Sheet1').trim().slice(0, 20) || 'Sheet1';
      const room = getOrCreateRoom(cleanRoom);
      const slot = getSlotForNewPlayer(room);

      if (!slot) {
        socket.emit('roomFull', { roomId: cleanRoom });
        return;
      }

      currentRoomId = cleanRoom;
      socket.join(cleanRoom);
      room.players[socket.id] = createPlayer(socket.id, slot);

      const playerCount = Object.keys(room.players).length;
      room.formula = playerCount === 2
        ? `=FIGHT(P1, P2) // Round ${room.round}`
        : `=WAITING("Open another tab to join ${cleanRoom}")`;

      const roomState = getPublicRoomState(room);
      socket.emit('init', { id: socket.id, slot, roomId: cleanRoom, roomState });
      io.to(cleanRoom).emit('roomUpdate', roomState);
    });

    socket.on('playerState', (state) => {
      const room = currentRoomId && getRoom(currentRoomId);
      const p = room && room.players[socket.id];
      if (!p) return;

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
      if (!attacker || !target) return;

      const dmg = Math.min(25, Math.max(5, Math.round(damage)));
      target.hp = Math.max(0, target.hp - dmg);

      const fnName = isSwingKick ? 'SWING_KICK' : 'PUNCH';
      room.formula = `=${fnName}(P${attacker.slot}, P${target.slot}, -${dmg})`;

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
        finishRound(io, room, attacker.slot, `=KO(P${attacker.slot}, "DEFEATED P${target.slot}")`);
      }
    });

    socket.on('fireWebShot', (proj) => {
      if (!currentRoomId || !getRoom(currentRoomId)) return;
      socket.to(currentRoomId).emit('opponentWebShot', { ownerId: socket.id, ...proj });
    });

    socket.on('webShotHit', ({ targetId }) => {
      const room = currentRoomId && getRoom(currentRoomId);
      if (!room || room.roundOver) return;

      const attacker = room.players[socket.id];
      const target = room.players[targetId];
      if (!attacker || !target) return;

      const dmg = 6;
      target.hp = Math.max(0, target.hp - dmg);
      room.formula = `=WEB_TRAP(P${attacker.slot}, P${target.slot}, -${dmg})`;

      io.to(currentRoomId).emit('webbed', {
        attackerId: socket.id,
        targetId,
        damage: dmg,
        targetHp: target.hp,
        durationMs: 1200,
        formula: room.formula
      });

      if (target.hp <= 0) {
        finishRound(io, room, attacker.slot, `=KO(P${attacker.slot}, "WEBBED OUT P${target.slot}")`);
      }
    });

    socket.on('ringOut', () => {
      const room = currentRoomId && getRoom(currentRoomId);
      if (!room || room.roundOver) return;

      const fallen = room.players[socket.id];
      if (!fallen) return;

      fallen.hp = 0;
      const other = Object.values(room.players).find(p => p.id !== socket.id);
      if (other) {
        finishRound(io, room, other.slot, `=#REF!(P${fallen.slot}) // P${other.slot} WINS`);
      } else {
        const spawn = getSpawnForSlot(fallen.slot);
        fallen.x = spawn.x;
        fallen.y = spawn.y;
        fallen.hp = MAX_HP;
        socket.emit('respawnSolo', { x: spawn.x, y: spawn.y, hp: MAX_HP });
      }
    });

    socket.on('disconnect', () => {
      const room = currentRoomId && getRoom(currentRoomId);
      if (!room) return;

      delete room.players[socket.id];
      if (Object.keys(room.players).length === 0) {
        deleteRoom(currentRoomId);
      } else {
        room.roundOver = false;
        room.formula = '=DISCONNECTED("Waiting for opponent...")';
        io.to(currentRoomId).emit('roomUpdate', getPublicRoomState(room));
      }
    });
  });
}

module.exports = { registerSocketHandlers };
