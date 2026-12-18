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
import { updateHud } from './hud.js';

export function tryJump() {
  const { me } = state;
  const isAcrobat = state.myStyle === 'acrobat';
  const jumpMult = isAcrobat ? 1.12 : 1;

  if (me.web) {
    me.web = null;
    me.vy = Math.min(me.vy, -320 * jumpMult);
    return;
  }
  if (me.onGround || me.climbing) {
    me.vy = JUMP_SPEED * jumpMult;
    me.onGround = false;
    me.climbing = false;
    me.jumpsLeft = isAcrobat ? 1 : 0;
  } else if (isAcrobat && me.jumpsLeft > 0) {
    // Acrobat mid-air double jump!
    me.vy = JUMP_SPEED * 1.05;
    me.jumpsLeft -= 1;
    state.particles.push({ x: me.x, y: me.y + 18, vx: -60, vy: 20, r: 4, color: '#6366f1', life: 0.25, maxLife: 0.25 });
    state.particles.push({ x: me.x, y: me.y + 18, vx: 60, vy: 20, r: 4, color: '#6366f1', life: 0.25, maxLife: 0.25 });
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

  const style = state.myStyle || 'striker';
  me.attacking = true;
  me.comboStep = ((me.comboStep || 0) + 1) % 3;
  me.attackTimer = 0.18;
  me.attackCooldown = style === 'striker' ? 0.26 : 0.38;

  const reach = style === 'striker' ? 76 : 68;
  const kbMult = style === 'sentinel' ? 1.3 : 1;

  // Hit any alive enemy within melee range (no friendly fire)
  const enemies = Object.values(players).filter(p => p.id !== myId && p.team !== myTeam && p.hp > 0);
  for (const opp of enemies) {
    const dx = opp.x - me.x;
    const dy = opp.y - me.y;
    const dist = Math.hypot(dx, dy);

    if (dist < reach) {
      const speed = Math.hypot(me.vx, me.vy);
      const isSwingKick = Boolean(me.web) || speed > 280 || (style === 'striker' && me.comboStep === 2);
      const damage = isSwingKick ? 18 : 11;
      const dir = dx >= 0 ? 1 : -1;

      emitMeleeHit({
        targetId: opp.id,
        damage,
        kx: dir * (isSwingKick ? 420 : 250) * kbMult,
        ky: (isSwingKick ? -280 : -180) * kbMult,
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
  const reloadTime = state.myStyle === 'bender' ? 0.32 : BOW_RELOAD_TIME;
  me.webShotCooldown = reloadTime;
  me.reloadProgress = 0;
  me.bowRelease = 1;

  const angle = Math.atan2(mouse.y - me.y, mouse.x - me.x);
  const el = state.myElement || 'fire';
  const speedMap = { fire: 1280, water: 1120, earth: 980, air: 1520 };
  const speed = speedMap[el] || 1250;
  const proj = {
    x: me.x + Math.cos(angle) * 20,
    y: me.y + Math.sin(angle) * 20,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    element: el,
    life: 1.0
  };
  webProjectiles.push({ ...proj, fromMe: true });
  emitFireWebShot(proj);
}

// Q Elemental Skill (4s cooldown): unique per element
export function tryElementalSkill(emitElementalSkill) {
  const { me, mouse, players, myId, myTeam } = state;
  if (!state.joined || me.hp <= 0 || state.phase !== 'playing' || me.skillCooldown > 0) return;

  const el = state.myElement || 'fire';
  me.skillCooldown = state.myStyle === 'bender' ? 3.0 : 4.0;
  updateHud();

  if (el === 'fire') {
    // PUBG Molotov-style arc: compute exact parabolic velocity to land right at the cursor
    const startX = me.x;
    const startY = me.y - 6;
    const targetX = Math.max(HEADER_W + 24, Math.min(WORLD_W - 24, mouse.x));
    const targetY = Math.max(HEADER_H + 24, Math.min(WORLD_H - 16, mouse.y));
    const dist = Math.hypot(targetX - startX, targetY - startY);
    const flightTime = Math.max(0.28, Math.min(0.75, dist / 650));
    const lavaGravity = 520;
    const vx = (targetX - startX) / flightTime;
    const vy = (targetY - startY - 0.5 * lavaGravity * flightTime * flightTime) / flightTime;

    emitElementalSkill({
      element: 'fire',
      x: startX,
      y: startY,
      vx,
      vy,
      life: flightTime
    });
  } else if (el === 'water') {
    // Tidal Surge: fluid dash toward cursor + self-heal
    const ang = Math.atan2(mouse.y - me.y, mouse.x - me.x);
    me.vx = Math.cos(ang) * 520;
    me.vy = Math.sin(ang) * 340 - 100;
    me.onGround = false;
    emitElementalSkill({ element: 'water', x: me.x, y: me.y });
  } else if (el === 'earth') {
    // Mountain-style Rock (~3cm / 120px diameter) rising from the ground in cursor direction
    const ang = Math.atan2(mouse.y - me.y, mouse.x - me.x);
    const dist = Math.min(160, Math.max(75, Math.hypot(mouse.x - me.x, mouse.y - me.y)));
    const targetX = me.x + Math.cos(ang) * dist;
    const targetY = me.y + Math.sin(ang) * dist;
    const rockW = 120;
    const rockH = 96;
    // Snap bottom of mountain rock to the nearest cell row base
    const rowIdx = Math.max(2, Math.min(ROWS, Math.ceil((targetY - HEADER_H) / CELL_H)));
    const baseY = HEADER_H + rowIdx * CELL_H;
    const wx = Math.max(HEADER_W + 6, Math.min(WORLD_W - rockW - 6, targetX - rockW / 2));
    const wy = Math.max(HEADER_H + 4, baseY - rockH);
    emitElementalSkill({ element: 'earth', x: wx, y: wy, wall: { x: wx, y: wy, w: rockW, h: rockH } });
  } else if (el === 'air') {
    // Launch a ~3cm diameter (120px) fast Cyclone toward target; enemies caught under it spin for 3s
    const ang = Math.atan2(mouse.y - me.y, mouse.x - me.x);
    const speed = 420;
    emitElementalSkill({
      element: 'air',
      x: me.x + Math.cos(ang) * 24,
      y: me.y + Math.sin(ang) * 24,
      vx: Math.cos(ang) * speed,
      vy: Math.sin(ang) * speed
    });
  }
}

// Special ability: automatically triggers when Power reaches 40/40
export function fireQuadSpecial(emitFireWebShot, emitSelfHeal) {
  const { me, mouse, webProjectiles, hitEffects } = state;
  if (!state.joined || me.hp <= 0 || state.phase !== 'playing') return;

  const el = state.myElement || 'fire';
  const baseAngle = Math.atan2(mouse.y - me.y, mouse.x - me.x);
  const offsets = [-0.15, -0.05, 0.05, 0.15];
  const speedMap = { fire: 1350, water: 1200, earth: 1080, air: 1580 };
  const speed = speedMap[el] || 1300;
  me.bowRelease = 1;

  for (const offset of offsets) {
    const angle = baseAngle + offset;
    const proj = {
      x: me.x + Math.cos(angle) * 20,
      y: me.y + Math.sin(angle) * 20,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      element: el,
      life: 1.0
    };
    webProjectiles.push({ ...proj, fromMe: true });
    emitFireWebShot(proj);
  }

  if (el === 'fire') {
    me.fireFlowUntil = performance.now() + 4000;
    hitEffects.push({ x: me.x, y: me.y - 16, text: '🔥 FIRE FLOW!', life: 1.0, color: '#ea580c' });
  } else if (el === 'water') {
    if (emitSelfHeal) emitSelfHeal(15);
    hitEffects.push({ x: me.x, y: me.y - 16, text: '💧 TSUNAMI!', life: 1.0, color: '#0284c7' });
  } else if (el === 'earth') {
    hitEffects.push({ x: me.x, y: me.y - 16, text: '🪨 TECTONIC SLAM!', life: 1.0, color: '#854d0e' });
  } else {
    me.vy = Math.min(me.vy, -360);
    hitEffects.push({ x: me.x, y: me.y - 16, text: '💨 CYCLONE!', life: 1.0, color: '#0d9488' });
  }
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
  const isSpun = performance.now() < (me.spunUntil || 0);
  const isFireFlow = performance.now() < (me.fireFlowUntil || 0);
  const styleSpeed = state.myStyle === 'acrobat' ? 1.12 : 1;
  const speedMult = (isSpun ? 0.25 : isWebbed ? 0.45 : 1) * (isFireFlow ? 1.25 : 1) * styleSpeed;

  if (state.screenShake > 0) state.screenShake = Math.max(0, state.screenShake - dt * 28);
  if (me.hitFlash > 0) me.hitFlash = Math.max(0, me.hitFlash - dt);
  for (const p of Object.values(players)) {
    if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt);
  }

  if (me.attackTimer > 0) {
    me.attackTimer -= dt;
    if (me.attackTimer <= 0) me.attacking = false;
  }
  if (me.attackCooldown > 0) me.attackCooldown -= dt;
  if (me.skillCooldown > 0) {
    me.skillCooldown = Math.max(0, me.skillCooldown - dt);
    updateHud();
  }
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

  // Expire temporary Earth Rock Walls & collide local player with them
  const nowMs = Date.now();
  for (let i = state.rockWalls.length - 1; i >= 0; i--) {
    const w = state.rockWalls[i];
    if (nowMs >= w.expiresAt) {
      state.rockWalls.splice(i, 1);
      continue;
    }
    if (
      me.x + PLAYER_R > w.x &&
      me.x - PLAYER_R < w.x + w.w &&
      me.y + PLAYER_HALF_H > w.y &&
      me.y - PLAYER_HALF_H < w.y + w.h
    ) {
      const overlapLeft = (me.x + PLAYER_R) - w.x;
      const overlapRight = (w.x + w.w) - (me.x - PLAYER_R);
      const overlapTop = (me.y + PLAYER_HALF_H) - w.y;
      const overlapBottom = (w.y + w.h) - (me.y - PLAYER_HALF_H);
      const minOverlap = Math.min(overlapLeft, overlapRight, overlapTop, overlapBottom);
      if (minOverlap === overlapTop && me.vy >= 0) {
        me.y = w.y - PLAYER_HALF_H;
        me.vy = 0;
        me.onGround = true;
      } else if (minOverlap === overlapBottom && me.vy < 0) {
        me.y = w.y + w.h + PLAYER_HALF_H;
        me.vy = 0;
      } else if (minOverlap === overlapLeft) {
        me.x = w.x - PLAYER_R;
        me.vx = 0;
      } else {
        me.x = w.x + w.w + PLAYER_R;
        me.vx = 0;
      }
    }
  }

  // Projectiles (hit any alive enemy on the opposite team or Rock Wall)
  const enemies = Object.values(players).filter(p => p.id !== myId && p.team !== myTeam && p.hp > 0);
  for (let i = webProjectiles.length - 1; i >= 0; i--) {
    const p = webProjectiles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;

    // Elemental trail particle
    if (Math.random() < 0.65) {
      const pColors = { fire: '#fb923c', water: '#38bdf8', earth: '#a8a29e', air: '#5eead4' };
      state.particles.push({
        x: p.x,
        y: p.y,
        vx: (Math.random() - 0.5) * 40,
        vy: (Math.random() - 0.5) * 40,
        r: 2.6,
        color: pColors[p.element || 'fire'] || '#fb923c',
        life: 0.2,
        maxLife: 0.2
      });
    }

    let remove = p.life <= 0 || p.x < HEADER_W || p.x > WORLD_W || p.y < HEADER_H || p.y > WORLD_H;

    // Blocked by Earth Rock Walls
    if (!remove) {
      for (const w of state.rockWalls) {
        if (p.x >= w.x && p.x <= w.x + w.w && p.y >= w.y && p.y <= w.y + w.h) {
          remove = true;
          break;
        }
      }
    }

    if (!remove && p.fromMe) {
      for (const opp of enemies) {
        if (Math.hypot(p.x - opp.x, p.y - opp.y) < PLAYER_R + 8) {
          const el = p.element || state.myElement || 'fire';
          const dir = p.vx >= 0 ? 1 : -1;
          const kx = el === 'earth' ? dir * 280 : el === 'air' ? dir * 220 : 0;
          const ky = el === 'earth' ? -160 : el === 'air' ? -140 : 0;
          net.emitWebShotHit({ targetId: opp.id, element: el, kx, ky });
          remove = true;
          break;
        }
      }
    }

    if (remove) webProjectiles.splice(i, 1);
  }

  // Update Air Cyclones (~1cm / 44px diameter): move toward target & spin enemies for 3s
  for (let i = state.cyclones.length - 1; i >= 0; i--) {
    const cyc = state.cyclones[i];
    if (nowMs >= cyc.expiresAt) {
      state.cyclones.splice(i, 1);
      continue;
    }
    cyc.x += cyc.vx * dt;
    cyc.y += cyc.vy * dt;
    // Bounce softly off arena bounds
    if (cyc.x < HEADER_W + cyc.r || cyc.x > WORLD_W - cyc.r) cyc.vx *= -0.8;
    if (cyc.y < HEADER_H + cyc.r || cyc.y > WORLD_H - cyc.r) cyc.vy *= -0.8;

    if (cyc.ownerId === myId) {
      for (const opp of enemies) {
        if (!cyc.hitIds.has(opp.id) && Math.hypot(cyc.x - opp.x, cyc.y - opp.y) < cyc.r + PLAYER_R) {
          cyc.hitIds.add(opp.id);
          net.emitCycloneHit(opp.id);
        }
      }
    }
  }

  // Update Fire Lava Balls -> land at exact cursor target & split like PUBG Molotov (~3cm / 120px diameter)
  for (let i = state.lavaBalls.length - 1; i >= 0; i--) {
    const b = state.lavaBalls[i];
    b.vy += 520 * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;

    const outOfBounds = b.x < HEADER_W + 10 || b.x > WORLD_W - 10 || b.y > WORLD_H - 10;
    if (b.life <= 0 || outOfBounds) {
      const px = Math.max(HEADER_W + 60, Math.min(WORLD_W - 60, b.x));
      const py = Math.max(HEADER_H + 60, Math.min(WORLD_H - 16, b.y));
      state.lavaPools.push({
        ownerId: b.ownerId,
        team: b.team,
        x: px,
        y: py,
        r: 60, // ~3cm diameter (120px)
        expiresAt: nowMs + 3500,
        lastTick: 0
      });
      // Molotov burst sparks
      for (let k = 0; k < 10; k++) {
        const a = (Math.PI * 2 * k) / 10;
        state.particles.push({
          x: px,
          y: py,
          vx: Math.cos(a) * (70 + Math.random() * 60),
          vy: Math.sin(a) * (50 + Math.random() * 50) - 40,
          r: 3,
          color: k % 2 === 0 ? '#ea580c' : '#fde047',
          life: 0.35,
          maxLife: 0.35
        });
      }
      state.lavaBalls.splice(i, 1);
    }
  }

  // Update Fire Molotov Lava Pools (burn enemies inside)
  for (let i = state.lavaPools.length - 1; i >= 0; i--) {
    const pool = state.lavaPools[i];
    if (nowMs >= pool.expiresAt) {
      state.lavaPools.splice(i, 1);
      continue;
    }
    if (Math.random() < 0.35) {
      state.particles.push({
        x: pool.x + (Math.random() - 0.5) * pool.r * 1.8,
        y: pool.y,
        vx: (Math.random() - 0.5) * 18,
        vy: -35 - Math.random() * 35,
        r: 2.5,
        color: Math.random() < 0.5 ? '#f97316' : '#fde047',
        life: 0.3,
        maxLife: 0.3
      });
    }
    if (pool.ownerId === myId && nowMs - pool.lastTick >= 600) {
      for (const opp of enemies) {
        if (Math.hypot(pool.x - opp.x, pool.y - opp.y) < pool.r + PLAYER_R) {
          pool.lastTick = nowMs;
          net.emitLavaBurnHit(opp.id);
          break;
        }
      }
    }
  }

  // Elemental AoE / skill visual effects
  for (let i = state.elementalFx.length - 1; i >= 0; i--) {
    state.elementalFx[i].life -= dt;
    if (state.elementalFx[i].life <= 0) state.elementalFx.splice(i, 1);
  }

  // Particles
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
    if (pt.life <= 0) state.particles.splice(i, 1);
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
      comboStep: me.comboStep || 0,
      bowPull: me.bowPull,
      bowRelease: me.bowRelease,
      reloadProgress: me.reloadProgress
    });
  }
}
