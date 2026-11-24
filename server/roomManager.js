const MAX_HP = 100;
const MAX_PER_TEAM = 4;

// Rooms map: roomId -> room object
const rooms = new Map();

function getOrCreateRoom(roomId) {
  if (!rooms.has(roomId)) {
    rooms.set(roomId, {
      id: roomId,
      players: {},
      scores: { A: 0, B: 0 },
      round: 1,
      roundOver: false,
      formula: '=READY("Waiting for players...")'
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

function getTeamCounts(room) {
  let A = 0;
  let B = 0;
  for (const p of Object.values(room.players)) {
    if (p.team === 'A') A++;
    else if (p.team === 'B') B++;
  }
  return { A, B };
}

function getSpawnForTeam(team, indexOnTeam) {
  const idx = indexOnTeam % MAX_PER_TEAM;
  // Spread teammates neatly across different rows/columns on their side
  const rowOffsets = [150, 276, 402, 528];
  const y = rowOffsets[idx];
  if (team === 'A') {
    return { x: 160 + (idx % 2) * 90, y, facing: 1 };
  }
  return { x: 1150 - (idx % 2) * 90, y, facing: -1 };
}

function createPlayer(socketId, name, team, indexOnTeam) {
  const spawn = getSpawnForTeam(team, indexOnTeam);
  return {
    id: socketId,
    name: name.slice(0, 16),
    team,
    color: team === 'A' ? '#d93025' : '#1a73e8',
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
    formula: room.formula,
    teamCounts: getTeamCounts(room)
  };
}

function resetPlayersForNextRound(room) {
  room.round += 1;
  room.roundOver = false;
  room.formula = `=FIGHT(TeamA, TeamB) // Round ${room.round}`;

  let idxA = 0;
  let idxB = 0;
  for (const p of Object.values(room.players)) {
    const idx = p.team === 'A' ? idxA++ : idxB++;
    const spawn = getSpawnForTeam(p.team, idx);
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
  MAX_PER_TEAM,
  getOrCreateRoom,
  getRoom,
  deleteRoom,
  getTeamCounts,
  getSpawnForTeam,
  createPlayer,
  getPublicRoomState,
  resetPlayersForNextRound
};
