const MAX_HP = 100;
const MAX_PER_TEAM = 4;
const VALID_ELEMENTS = ['fire', 'water', 'earth', 'air'];
const VALID_STYLES = ['striker', 'acrobat', 'sentinel', 'bender'];
const VALID_MAPS = ['sheet1', 'sheet2', 'sheet3'];

function sanitizeMap(m) {
  return VALID_MAPS.includes(m) ? m : 'sheet1';
}

function sanitizeElement(el) {
  return VALID_ELEMENTS.includes(el) ? el : 'fire';
}

function sanitizeStyle(st) {
  return VALID_STYLES.includes(st) ? st : 'striker';
}

const ENTRY_EMOTES = [
  '⚡ BRING IT!',
  '🔥 LET\'S GO!',
  '💥 READY!',
  '👊 FIGHT!',
  '⚔️ NO MERCY!',
  '🚀 INCOMING!',
  '😈 GAME ON!',
  '⭐ WATCH OUT!'
];

// Rooms map: roomId -> room object
const rooms = new Map();

function getOrCreateRoom(roomId, hostId = null) {
  if (!rooms.has(roomId)) {
    rooms.set(roomId, {
      id: roomId,
      hostId,
      players: {},
      rockWalls: [],
      cellPickups: [],
      mapId: 'sheet1',
      maxRounds: 3,
      roundStartedAt: 0,
      suddenDeathLevel: 0,
      lastPickupAt: 0,
      scores: { A: 0, B: 0 },
      round: 1,
      roundOver: false,
      phase: 'lobby', // 'lobby' | 'countdown' | 'intro' | 'playing'
      countdown: 0,
      countdownTimer: null,
      formula: '=LOBBY("Enter name & choose a team")'
    });
  }
  return rooms.get(roomId);
}

function getRoom(roomId) {
  return rooms.get(roomId);
}

function deleteRoom(roomId) {
  const room = rooms.get(roomId);
  if (room && room.countdownTimer) {
    clearInterval(room.countdownTimer);
  }
  rooms.delete(roomId);
}

function getTeamSlots(room) {
  const slots = {
    A: [null, null, null, null],
    B: [null, null, null, null]
  };
  for (const p of Object.values(room.players)) {
    if (slots[p.team] && p.slotIndex >= 0 && p.slotIndex < MAX_PER_TEAM) {
      slots[p.team][p.slotIndex] = {
        id: p.id,
        name: p.name,
        team: p.team,
        element: p.element,
        style: p.style,
        slotIndex: p.slotIndex,
        ready: p.ready
      };
    }
  }
  return slots;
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

function findAvailableSlot(room, team, preferredIndex) {
  const slots = getTeamSlots(room)[team];
  if (
    typeof preferredIndex === 'number' &&
    preferredIndex >= 0 &&
    preferredIndex < MAX_PER_TEAM &&
    !slots[preferredIndex]
  ) {
    return preferredIndex;
  }
  return slots.findIndex(s => s === null);
}

function getSpawnForTeam(team, slotIndex) {
  const idx = slotIndex % MAX_PER_TEAM;
  const rowOffsets = [150, 276, 402, 528];
  const y = rowOffsets[idx];
  if (team === 'A') {
    return { x: 180 + (idx % 2) * 85, y, facing: 1 };
  }
  return { x: 1130 - (idx % 2) * 85, y, facing: -1 };
}

function createPlayer(socketId, name, team, slotIndex, element = 'fire', style = 'striker') {
  const spawn = getSpawnForTeam(team, slotIndex);
  const emote = ENTRY_EMOTES[(slotIndex + (team === 'B' ? 4 : 0)) % ENTRY_EMOTES.length];
  return {
    id: socketId,
    name: name.slice(0, 7),
    team,
    element: sanitizeElement(element),
    style: sanitizeStyle(style),
    slotIndex,
    ready: false,
    emote,
    color: team === 'A' ? '#d93025' : '#1a73e8',
    x: spawn.x,
    y: spawn.y,
    vx: 0,
    vy: 0,
    facing: spawn.facing,
    hp: MAX_HP,
    lastHitAt: 0,
    web: null,
    wallCling: 0,
    attacking: false,
    webbedUntil: 0,
    stats: {
      damageDealt: 0,
      kos: 0,
      shotsFired: 0,
      shotsHit: 0,
      pickups: 0
    }
  };
}

function canStartMatch(room) {
  if (!room || room.phase !== 'lobby') return false;
  const players = Object.values(room.players);
  const teamA = players.filter(p => p.team === 'A');
  const teamB = players.filter(p => p.team === 'B');
  return players.length >= 2 && teamA.length >= 1 && teamB.length >= 1 && players.every(p => p.ready);
}

function getPublicRoomState(room) {
  const now = Date.now();
  if (Array.isArray(room.rockWalls)) {
    room.rockWalls = room.rockWalls.filter(w => w.expiresAt > now);
  }
  return {
    players: room.players,
    rockWalls: room.rockWalls || [],
    cellPickups: room.cellPickups || [],
    mapId: room.mapId || 'sheet1',
    maxRounds: room.maxRounds || 3,
    suddenDeathLevel: room.suddenDeathLevel || 0,
    hostId: room.hostId,
    canStart: canStartMatch(room),
    scores: room.scores,
    round: room.round,
    roundOver: room.roundOver,
    phase: room.phase,
    countdown: room.countdown,
    formula: room.formula,
    teamCounts: getTeamCounts(room),
    slots: getTeamSlots(room)
  };
}

function resetPlayersForNextRound(room) {
  room.round += 1;
  room.roundOver = false;
  room.rockWalls = [];
  room.cellPickups = [];
  room.roundStartedAt = Date.now();
  room.suddenDeathLevel = 0;
  room.lastPickupAt = Date.now();
  room.formula = `=FIGHT(TeamA, TeamB) // Round ${room.round}`;

  for (const p of Object.values(room.players)) {
    const spawn = getSpawnForTeam(p.team, p.slotIndex);
    p.x = spawn.x;
    p.y = spawn.y;
    p.vx = 0;
    p.vy = 0;
    p.facing = spawn.facing;
    p.hp = MAX_HP;
    p.lastHitAt = 0;
    p.web = null;
    p.attacking = false;
  }
}

function resetRoomToLobby(room) {
  room.phase = 'lobby';
  room.round = 1;
  room.roundOver = false;
  room.scores = { A: 0, B: 0 };
  room.rockWalls = [];
  room.cellPickups = [];
  room.suddenDeathLevel = 0;
  room.roundStartedAt = 0;
  room.formula = '=LOBBY("Match finished! Ready up for a new match")';
  for (const p of Object.values(room.players)) {
    const spawn = getSpawnForTeam(p.team, p.slotIndex);
    p.x = spawn.x;
    p.y = spawn.y;
    p.vx = 0;
    p.vy = 0;
    p.facing = spawn.facing;
    p.hp = MAX_HP;
    p.ready = false;
    p.lastHitAt = 0;
    p.web = null;
    p.attacking = false;
    p.stats = { damageDealt: 0, kos: 0, shotsFired: 0, shotsHit: 0, pickups: 0 };
  }
}

function getAllRooms() {
  return rooms.values();
}

module.exports = {
  MAX_HP,
  MAX_PER_TEAM,
  VALID_ELEMENTS,
  VALID_STYLES,
  VALID_MAPS,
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
};
