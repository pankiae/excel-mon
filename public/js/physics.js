import {
  HEADER_W,
  HEADER_H,
  CELL_H,
  ROWS,
  WORLD_W,
  WORLD_H,
  GRAVITY,
  MOVE_ACCEL,
  MAX_MOVE_SPEED,
  JUMP_SPEED,
  CLIMB_SPEED,
  PLAYER_R,
  PLAYER_HALF_H
} from './config.js';
import { state } from './state.js';

export function tryJump() {
  const { me } = state;
  if (me.web) {
    me.web = null;
    me.vy = Math.min(me.vy, -320);
    return;
  }
  if (me.onGround || me.climbing) {
    me.vy = JUMP_SPEED;
    me.onGround = false;
    me.climbing = false;
  }
}

export function tryAttachWeb(tx, ty) {
  const { me } = state;
  if (tx < HEADER_W || tx > WORLD_W || ty < HEADER_H || ty > WORLD_H) return;

  const distToPlayer = Math.hypot(tx - me.x, ty - me.y);
  if (distToPlayer > 20 && distToPlayer < 560) {
    me.web = {
      ax: tx,
      ay: ty,
      len: Math.max(30, distToPlayer)
    };
    me.onGround = false;
    me.climbing = false;
  }
}

export function tryMelee(emitMeleeHit) {
  const { me, players, myId, myTeam } = state;
  if (!state.joined || me.hp <= 0 || me.attackCooldown > 0) return;

  me.attacking = true;
  me.attackTimer = 0.18;
  me.attackCooldown = 0.38;

  // Hit any alive enemy within melee range (no friendly fire)
  const enemies = Object.values(players).filter(p => p.id !== myId && p.team !== myTeam && p.hp > 0);
  for (const opp of enemies) {
    const dx = opp.x - me.x;
    const dy = opp.y - me.y;
    const dist = Math.hypot(dx, dy);

    if (dist < 68) {
      const speed = Math.hypot(me.vx, me.vy);
      const isSwingKick = Boolean(me.web) || speed > 280;
      const damage = isSwingKick ? 18 : 11;
      const dir = dx >= 0 ? 1 : -1;

      emitMeleeHit({
        targetId: opp.id,
        damage,
        kx: dir * (isSwingKick ? 420 : 250),
        ky: isSwingKick ? -280 : -180,
        isSwingKick
      });
    }
  }
}

const BOW_RELOAD_TIME = 0.45;

export function tryWebShot(emitFireWebShot) {
  const { me, mouse, webProjectiles } = state;
  if (!state.joined || me.hp <= 0) return;
  // Strictly one active bullet at a time per player + reload gap
  if (me.webShotCooldown > 0 || webProjectiles.some(p => p.fromMe)) return;
  me.webShotCooldown = BOW_RELOAD_TIME;
  me.reloadProgress = 0;
  me.bowRelease = 1;

  const angle = Math.atan2(mouse.y - me.y, mouse.x - me.x);
  const speed = 1250;
  const proj = {
    x: me.x + Math.cos(angle) * 20,
    y: me.y + Math.sin(angle) * 20,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    life: 1.0
  };
  webProjectiles.push({ ...proj, fromMe: true });
  emitFireWebShot(proj);
}

// Special ability: automatically fires 4 arrows at once in a spread when Power reaches 40/40
export function fireQuadSpecial(emitFireWebShot) {
  const { me, mouse, webProjectiles, hitEffects } = state;
  if (!state.joined || me.hp <= 0 || state.phase !== 'playing') return;

  const baseAngle = Math.atan2(mouse.y - me.y, mouse.x - me.x);
  const offsets = [-0.15, -0.05, 0.05, 0.15];
  const speed = 1300;
  me.bowRelease = 1;

  for (const offset of offsets) {
    const angle = baseAngle + offset;
    const proj = {
      x: me.x + Math.cos(angle) * 20,
      y: me.y + Math.sin(angle) * 20,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 1.0
    };
    webProjectiles.push({ ...proj, fromMe: true });
    emitFireWebShot(proj);
  }

  hitEffects.push({ x: me.x, y: me.y - 16, text: '⚡ QUAD SHOT!', life: 0.9, color: '#d97706' });
}

export function updatePhysics(dt, net) {
  if (state.phase === 'intro') {
    state.introProgress = Math.min(1, state.introProgress + dt / 1.8);
    return;
  }
  if (!state.joined || state.roundOver || state.phase !== 'playing') return;

  const { me, keys, players, myId, myTeam, webProjectiles, hitEffects } = state;
  if (me.hp <= 0) return;
  const isWebbed = performance.now() < me.webbedUntil;
  const speedMult = isWebbed ? 0.45 : 1;

  if (me.attackTimer > 0) {
    me.attackTimer -= dt;
    if (me.attackTimer <= 0) me.attacking = false;
  }
  if (me.attackCooldown > 0) me.attackCooldown -= dt;
  if (me.webShotCooldown > 0) {
    me.webShotCooldown = Math.max(0, me.webShotCooldown - dt);
    me.reloadProgress = 1 - me.webShotCooldown / BOW_RELOAD_TIME;
  } else {
    me.reloadProgress = 1;
  }

  // Crossbow pull-back charge (only when reloaded & holding Left-Click) & snap-release decay
  if (state.mouse.leftDown && me.webShotCooldown <= 0 && !me.web && !me.climbing) {
    me.bowPull = Math.min(1, me.bowPull + dt * 4.5);
  } else {
    me.bowPull = Math.max(0, me.bowPull - dt * 8);
  }
  if (me.bowRelease > 0) {
    me.bowRelease = Math.max(0, me.bowRelease - dt * 6.5);
  }

  const moveLeft = keys['a'] || keys['arrowleft'];
  const moveRight = keys['d'] || keys['arrowright'];
  const climbUp = keys['w'] || keys['arrowup'];
  const climbDown = keys['s'] || keys['arrowdown'];

  // Horizontal movement
  if (moveLeft) {
    me.vx -= MOVE_ACCEL * speedMult * dt;
    me.facing = -1;
  } else if (moveRight) {
    me.vx += MOVE_ACCEL * speedMult * dt;
    me.facing = 1;
  } else if (me.onGround || me.climbing) {
    me.vx *= Math.pow(0.0005, dt);
  }

  if (!me.web) {
    me.vx = Math.max(-MAX_MOVE_SPEED * speedMult, Math.min(MAX_MOVE_SPEED * speedMult, me.vx));
  }

  const prevFeetY = me.y + PLAYER_HALF_H;
  const movingHoriz = moveLeft || moveRight;
  const isDiagonalUp = climbUp && movingHoriz;
  const isDiagonalDown = climbDown && movingHoriz;

  // Vertical movement: Web-Zip > Diagonal Jump-Up/Drop > Straight Vertical Climb > Gravity
  if (me.web) {
    me.climbing = false;
    me.onGround = false;
    const dx = me.web.ax - me.x;
    const dy = me.web.ay - me.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 18) {
      me.vx += (dx / dist) * 1650 * dt;
      me.vy += (dy / dist) * 1650 * dt;
    } else {
      me.web = null;
    }
  } else if (isDiagonalUp) {
    // Real diagonal jump-climb: launch in a snappy parabolic arc whenever grounded
    me.climbing = false;
    if (me.onGround) {
      me.vy = JUMP_SPEED * 0.92;
      me.onGround = false;
    }
    me.vy += GRAVITY * dt;
  } else if (isDiagonalDown) {
    // Real diagonal jump-drop: hop off the cell base and fall with gravity
    me.climbing = false;
    if (me.onGround) {
      me.vy = 110;
      me.onGround = false;
    }
    me.vy += GRAVITY * dt;
  } else if (climbUp || climbDown) {
    // Straight up/down: climb cells like stairs/building
    me.climbing = true;
    me.onGround = false;
    me.vy = climbUp ? -CLIMB_SPEED * speedMult : CLIMB_SPEED * speedMult;
  } else {
    // Real gravity settles the character cleanly onto the cell base below
    me.climbing = false;
    me.vy += GRAVITY * dt;
  }

  me.x += me.vx * dt;
  me.y += me.vy * dt;

  // Settle onto the nearest cell base (row bottom gridline) when falling & not climbing/webbing/dropping
  const newFeetY = me.y + PLAYER_HALF_H;
  me.onGround = false;

  if (!me.climbing && !me.web && !isDiagonalDown && me.vy >= 0) {
    // Check if feet crossed any row's bottom gridline
    const prevRow = Math.floor((prevFeetY - HEADER_H - 0.5) / CELL_H);
    const nextRow = Math.floor((newFeetY - HEADER_H) / CELL_H);
    if (nextRow > prevRow && nextRow >= 1 && nextRow <= ROWS) {
      const floorY = HEADER_H + nextRow * CELL_H;
      me.y = floorY - PLAYER_HALF_H;
      me.vy = 0;
      me.onGround = true;
    }
  }

  // Keep inside all 4 sheet boundaries (bottom edge is row 28's base)
  if (me.x < HEADER_W + PLAYER_R) {
    me.x = HEADER_W + PLAYER_R;
    me.vx = 0;
  }
  if (me.x > WORLD_W - PLAYER_R) {
    me.x = WORLD_W - PLAYER_R;
    me.vx = 0;
  }
  if (me.y < HEADER_H + PLAYER_HALF_H) {
    me.y = HEADER_H + PLAYER_HALF_H;
    if (me.vy < 0) me.vy = 0;
  }
  if (me.y > WORLD_H - PLAYER_HALF_H) {
    me.y = WORLD_H - PLAYER_HALF_H;
    me.vy = 0;
    me.onGround = true;
  }

  // Projectiles (hit any alive enemy on the opposite team)
  const enemies = Object.values(players).filter(p => p.id !== myId && p.team !== myTeam && p.hp > 0);
  for (let i = webProjectiles.length - 1; i >= 0; i--) {
    const p = webProjectiles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;

    let remove = p.life <= 0 || p.x < HEADER_W || p.x > WORLD_W || p.y < HEADER_H || p.y > WORLD_H;

    if (!remove && p.fromMe) {
      for (const opp of enemies) {
        if (Math.hypot(p.x - opp.x, p.y - opp.y) < PLAYER_R + 8) {
          net.emitWebShotHit(opp.id);
          remove = true;
          break;
        }
      }
    }

    if (remove) webProjectiles.splice(i, 1);
  }

  // Floating damage text
  for (let i = hitEffects.length - 1; i >= 0; i--) {
    hitEffects[i].y -= 35 * dt;
    hitEffects[i].life -= dt;
    if (hitEffects[i].life <= 0) hitEffects.splice(i, 1);
  }

  if (myId) {
    net.emitPlayerState({
      x: me.x,
      y: me.y,
      vx: me.vx,
      vy: me.vy,
      facing: me.facing,
      web: me.web,
      wallCling: me.climbing ? 1 : 0,
      attacking: me.attacking,
      bowPull: me.bowPull,
      bowRelease: me.bowRelease,
      reloadProgress: me.reloadProgress
    });
  }
}
