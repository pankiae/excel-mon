const MAX_HP = 100;

// Rooms map: roomId -> room object
const rooms = new Map();

function getOrCreateRoom(roomId) {
  if (!rooms.has(roomId)) {
    rooms.set(roomId, {
      id: roomId,
      players: {},
      scores: { 1: 0, 2: 0 },
      round: 1,
      roundOver: false,
      formula: '=READY("Waiting for Player 2...")'
    });
  }
  return rooms.get(roomId);
}

function getRoom(roomId) {
  return rooms.get(roomId);
}

function deleteRoom(roomId) {
  rooms.delete(roomId);
}

function getSlotForNewPlayer(room) {
  const taken = new Set(Object.values(room.players).map(p => p.slot));
  if (!taken.has(1)) return 1;
  if (!taken.has(2)) return 2;
  return null;
}

function getSpawnForSlot(slot) {
  if (slot === 1) return { x: 220, y: 420, facing: 1 };
  return { x: 1060, y: 420, facing: -1 };
}

function createPlayer(socketId, slot) {
  const spawn = getSpawnForSlot(slot);
  return {
    id: socketId,
    slot,
    name: slot === 1 ? 'P1 (Red)' : 'P2 (Blue)',
    color: slot === 1 ? '#d93025' : '#1a73e8',
    x: spawn.x,
    y: spawn.y,
    vx: 0,
    vy: 0,
    facing: spawn.facing,
    hp: MAX_HP,
    web: null,
    wallCling: 0,
    attacking: false,
    webbedUntil: 0
  };
}

function getPublicRoomState(room) {
  return {
    players: room.players,
    scores: room.scores,
    round: room.round,
    roundOver: room.roundOver,
    formula: room.formula
  };
}

function resetPlayersForNextRound(room) {
  room.round += 1;
  room.roundOver = false;
  room.formula = `=FIGHT(P1, P2) // Round ${room.round}`;

  for (const p of Object.values(room.players)) {
    const spawn = getSpawnForSlot(p.slot);
    p.x = spawn.x;
    p.y = spawn.y;
    p.vx = 0;
    p.vy = 0;
    p.facing = spawn.facing;
    p.hp = MAX_HP;
    p.web = null;
    p.attacking = false;
  }
}

module.exports = {
  MAX_HP,
  getOrCreateRoom,
  getRoom,
  deleteRoom,
  getSlotForNewPlayer,
  getSpawnForSlot,
  createPlayer,
  getPublicRoomState,
  resetPlayersForNextRound
};
