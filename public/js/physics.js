import {
  COLS,
  HEADER_W,
  HEADER_H,
  CELL_W,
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
  PLAYER_HALF_H,
  MAPS
} from './config.js';
import { state } from './state.js';
import { updateHud } from './hud.js';
import { sfx } from './sfx.js';
import { getAvatar } from '../avatars/index.js';

export function tryDash() {
  const { me } = state;
  if (me.hp <= 0 || me.dashCooldown > 0) return;
  if (performance.now() < (me.frozenUntil || 0)) return;
  const now = performance.now();
  me.dashCooldown = 1.6;
  me.dashUntil = now + 180;
  me.invulnUntil = now + 240;
  me.vx = (me.facing || 1) * 760;
  me.vy = Math.min(me.vy, -40);
  sfx.playDash();
  for (let i = 0; i < 8; i++) {
    state.particles.push({
      x: me.x - me.facing * 8,
      y: me.y + (Math.random() - 0.5) * 26,
      vx: -me.facing * (120 + Math.random() * 140),
      vy: (Math.random() - 0.5) * 60,
      r: 3 + Math.random() * 2,
      color: '#e2e8f0',
      life: 0.25,
      maxLife: 0.25
    });
  }
}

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
    const boostMult = performance.now() < (me.speedBoostUntil || 0) ? 1.12 : 1;
    me.vy = JUMP_SPEED * jumpMult * boostMult;
    me.onGround = false;
    me.climbing = false;
    me.jumpsLeft = isAcrobat ? 1 : 0;
    sfx.playJump();
  } else if (isAcrobat && me.jumpsLeft > 0) {
    // Acrobat mid-air double jump!
    me.vy = JUMP_SPEED * 1.05;
    me.jumpsLeft -= 1;
    sfx.playJump();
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
    sfx.playWebZip();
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
  sfx.playSwing(Boolean(me.web) || (style === 'striker' && me.comboStep === 2));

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
const STATE_SYNC_INTERVAL_MS = 33; // ~30Hz cap so 60Hz/120Hz/240Hz screens send identical traffic
let lastStateEmitAt = 0;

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
  const speed = getAvatar(el).projectile.speed || 1250;
  const proj = {
    x: me.x + Math.cos(angle) * 20,
    y: me.y + Math.sin(angle) * 20,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    element: el,
    life: 1.0
  };
  webProjectiles.push({ ...proj, fromMe: true });
  sfx.playShoot(el);
  emitFireWebShot(proj);
}

// Q Elemental Skill (4s cooldown): unique per element
export function tryElementalSkill(emitElementalSkill) {
  const { me, mouse, players, myId, myTeam } = state;
  if (!state.joined || me.hp <= 0 || state.phase !== 'playing' || me.skillCooldown > 0) return;

  const el = state.myElement || 'fire';
  me.skillCooldown = state.myStyle === 'bender' ? 3.0 : 4.0;
  sfx.playSkill(el);
  updateHud();

  if (el === 'fire') {
    // Drop from the sky (top of the sheet) straight onto the cursor and split into a Molotov fire pool
    const targetX = Math.max(HEADER_W + 60, Math.min(WORLD_W - 60, mouse.x));
    const targetY = Math.max(HEADER_H + 30, Math.min(WORLD_H - 16, mouse.y));
    const startY = HEADER_H;
    const dropSpeed = 920;
    const flightTime = Math.max(0.12, (targetY - startY) / dropSpeed);

    emitElementalSkill({
      element: 'fire',
      x: targetX,
      y: startY,
      targetY,
      vx: 0,
      vy: dropSpeed,
      life: flightTime + 0.1
    });
  } else if (el === 'water') {
    // Pour rain & slippery water puddle for 5s right where the cursor is placed
    const targetX = Math.max(HEADER_W + 60, Math.min(WORLD_W - 60, mouse.x));
    const targetY = Math.max(HEADER_H + 55, Math.min(WORLD_H - 12, mouse.y));
    emitElementalSkill({ element: 'water', x: targetX, y: targetY });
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
    const speed = 580;
    emitElementalSkill({
      element: 'air',
      x: me.x + Math.cos(ang) * 24,
      y: me.y + Math.sin(ang) * 24,
      vx: Math.cos(ang) * speed,
      vy: Math.sin(ang) * speed
    });
  }
}

export function updatePhysics(dt, net) {
  if (state.phase === 'intro') {
    state.introProgress = Math.min(1, state.introProgress + dt / 1.8);
    return;
  }
  if (!state.joined || state.roundOver || state.phase !== 'playing') return;

  const { me, keys, players, myId, myTeam, webProjectiles, hitEffects } = state;
  const isAlive = me.hp > 0;

  if (state.screenShake > 0) state.screenShake = Math.max(0, state.screenShake - dt * 28);
  if (me.hitFlash > 0) me.hitFlash = Math.max(0, me.hitFlash - dt);
  for (const p of Object.values(players)) {
    if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt);
  }

  if (isAlive) {
  const nowPerf = performance.now();
  const isWebbed = nowPerf < me.webbedUntil;
  const isSpun = nowPerf < (me.spunUntil || 0);
  const isSlipping = nowPerf < (me.slippingUntil || 0);
  const isKnockedDown = nowPerf < (me.knockdownUntil || 0);
  const isFrozen = nowPerf < (me.frozenUntil || 0);
  const isDashing = nowPerf < (me.dashUntil || 0);
  const isSpeedBoost = nowPerf < (me.speedBoostUntil || 0);
  const isFireFlow = nowPerf < (me.fireFlowUntil || 0);
  const styleSpeed = state.myStyle === 'acrobat' ? 1.12 : 1;
  const speedMult = (isFrozen ? 0 : isSpun ? 0.25 : isWebbed ? 0.45 : 1) * (isFireFlow ? 1.25 : 1) * (isSpeedBoost ? 1.4 : 1) * styleSpeed;

  if (me.dashCooldown > 0) me.dashCooldown = Math.max(0, me.dashCooldown - dt);

  if (me.attackTimer > 0) {
    me.attackTimer -= dt;
    if (me.attackTimer <= 0) me.attacking = false;
  }
  if (me.attackCooldown > 0) me.attackCooldown -= dt;
  if (me.skillCooldown > 0) {
    me.skillCooldown = Math.max(0, me.skillCooldown - dt);
    updateHud();
  }
  const reloadTime = state.myStyle === 'bender' ? 0.32 : BOW_RELOAD_TIME;
  if (me.webShotCooldown > 0) {
    me.webShotCooldown = Math.max(0, me.webShotCooldown - dt);
    me.reloadProgress = Math.max(0, Math.min(1, 1 - me.webShotCooldown / reloadTime));
  } else {
    me.reloadProgress = 1;
  }

  // Continuous auto-fire while holding Left-Click (uses existing cooldown & projectile speed)
  if (state.mouse.leftDown && state.phase === 'playing' && !state.roundOver && !state.bossMode) {
    if (me.webShotCooldown <= 0 && !state.webProjectiles.some(p => p.fromMe)) {
      tryWebShot(net.emitFireWebShot);
    }
  }
  if (state.mouse.leftDown && !me.web && !me.climbing) {
    me.bowPull = Math.min(1, me.bowPull + dt * 4.5);
  } else {
    me.bowPull = Math.max(0, me.bowPull - dt * 8);
  }
  if (me.bowRelease > 0) {
    me.bowRelease = Math.max(0, me.bowRelease - dt * 6.5);
  }

  const moveLeft = !isKnockedDown && !isFrozen && (keys['a'] || keys['arrowleft']);
  const moveRight = !isKnockedDown && !isFrozen && (keys['d'] || keys['arrowright']);
  const climbUp = !isKnockedDown && !isFrozen && (keys['w'] || keys['arrowup']);
  const climbDown = !isKnockedDown && !isFrozen && (keys['s'] || keys['arrowdown']);

  // Horizontal movement (low-traction wet-floor sliding & run-slip when slipping)
  const traction = isSlipping ? 0.42 : 1;
  if (moveLeft) {
    me.vx -= MOVE_ACCEL * speedMult * traction * dt;
    me.facing = -1;
  } else if (moveRight) {
    me.vx += MOVE_ACCEL * speedMult * traction * dt;
    me.facing = 1;
  } else if (me.onGround || me.climbing) {
    me.vx *= Math.pow(isSlipping ? 0.32 : 0.0005, dt);
  }

  // Run-slip water splash droplets kicking up at feet while sliding (frame-rate independent)
  if (isSlipping && Math.abs(me.vx) > 60 && Math.random() < 0.55 * dt * 60) {
    state.particles.push({
      x: me.x,
      y: me.y + PLAYER_HALF_H - 2,
      vx: -me.vx * 0.25 + (Math.random() - 0.5) * 40,
      vy: -45 - Math.random() * 55,
      r: 2.3,
      color: '#38bdf8',
      life: 0.28,
      maxLife: 0.28
    });
  }

  if (!me.web && !isDashing) {
    const maxVx = MAX_MOVE_SPEED * speedMult * (isSlipping ? 1.35 : 1);
    me.vx = Math.max(-maxVx, Math.min(maxVx, me.vx));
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

  } // end if (isAlive)

  // Map blocks collision (Sheet2 Merged Cells & Sheet3 Pivot Table spring platforms)
  const activeMap = MAPS[state.mapId] || MAPS.sheet1;
  if (isAlive && activeMap.blocks && activeMap.blocks.length > 0) {
    for (const b of activeMap.blocks) {
      if (
        me.x + PLAYER_R > b.x &&
        me.x - PLAYER_R < b.x + b.w &&
        me.y + PLAYER_HALF_H > b.y &&
        me.y - PLAYER_HALF_H < b.y + b.h
      ) {
        if (b.bounce && me.vy >= 0 && (me.y + PLAYER_HALF_H) - b.y <= 18) {
          me.y = b.y - PLAYER_HALF_H;
          me.vy = -640;
          me.onGround = false;
          sfx.playJump();
          for (let k = 0; k < 6; k++) {
            state.particles.push({
              x: me.x + (Math.random() - 0.5) * 24,
              y: b.y,
              vx: (Math.random() - 0.5) * 120,
              vy: -60 - Math.random() * 80,
              r: 3,
              color: '#10b981',
              life: 0.3,
              maxLife: 0.3
            });
          }
        } else if (b.solid) {
          const overlapLeft = (me.x + PLAYER_R) - b.x;
          const overlapRight = (b.x + b.w) - (me.x - PLAYER_R);
          const overlapTop = (me.y + PLAYER_HALF_H) - b.y;
          const overlapBottom = (b.y + b.h) - (me.y - PLAYER_HALF_H);
          const minOverlap = Math.min(overlapLeft, overlapRight, overlapTop, overlapBottom);
          if (minOverlap === overlapTop && me.vy >= 0) {
            me.y = b.y - PLAYER_HALF_H;
            me.vy = 0;
            me.onGround = true;
          } else if (minOverlap === overlapBottom && me.vy < 0) {
            me.y = b.y + b.h + PLAYER_HALF_H;
            me.vy = 0;
          } else if (minOverlap === overlapLeft) {
            me.x = b.x - PLAYER_R;
            me.vx = Math.min(0, me.vx);
          } else if (minOverlap === overlapRight) {
            me.x = b.x + b.w + PLAYER_R;
            me.vx = Math.max(0, me.vx);
          }
        }
      }
    }
  }

  // Expire temporary Earth Rock Walls & collide local player (if alive) with them
  const nowMs = Date.now();
  for (let i = state.rockWalls.length - 1; i >= 0; i--) {
    const w = state.rockWalls[i];
    const timeLeft = w.expiresAt - nowMs;
    if (timeLeft <= 650 && !w.crumbled) {
      w.crumbled = true;
      for (let k = 0; k < 12; k++) {
        state.particles.push({
          x: w.x + Math.random() * w.w,
          y: w.y + Math.random() * w.h,
          vx: (Math.random() - 0.5) * 140,
          vy: -30 - Math.random() * 80,
          r: 2.5 + Math.random() * 2.5,
          color: k % 2 === 0 ? '#64748b' : '#94a3b8',
          life: 0.45,
          maxLife: 0.45
        });
      }
    }
    if (timeLeft <= 0) {
      state.rockWalls.splice(i, 1);
      continue;
    }
    if (
      isAlive &&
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

    // Elemental trail particle (frame-rate independent)
    if (Math.random() < 0.65 * dt * 60) {
      const pColor = getAvatar(p.element || 'fire').colors.particle || '#fb923c';
      state.particles.push({
        x: p.x,
        y: p.y,
        vx: (Math.random() - 0.5) * 40,
        vy: (Math.random() - 0.5) * 40,
        r: 2.6,
        color: pColor,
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

  // Update Fire Lava Drops -> drop straight onto cursor & split like fire Molotov (~3cm / 120px diameter)
  for (let i = state.lavaBalls.length - 1; i >= 0; i--) {
    const b = state.lavaBalls[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;

    const reachedTarget = typeof b.targetY === 'number' && b.y >= b.targetY;
    const outOfBounds = b.y > WORLD_H - 10;
    if (reachedTarget || b.life <= 0 || outOfBounds) {
      const px = Math.max(HEADER_W + 60, Math.min(WORLD_W - 60, b.x));
      const py = Math.max(HEADER_H + 30, Math.min(WORLD_H - 16, typeof b.targetY === 'number' ? b.targetY : b.y));
      state.lavaPools.push({
        ownerId: b.ownerId,
        team: b.team,
        x: px,
        y: py,
        r: 60, // ~3cm diameter (120px)
        expiresAt: nowMs + 3500,
        lastTick: 0
      });
      sfx.playFireWoodBurn(3.5);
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
    if (Math.random() < 0.35 * dt * 60) {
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

  // Update Water Rain Zones (5s rain & slippery puddle: enemies slip & take minor damage)
  for (let i = state.rainZones.length - 1; i >= 0; i--) {
    const rz = state.rainZones[i];
    if (nowMs >= rz.expiresAt) {
      state.rainZones.splice(i, 1);
      continue;
    }
    if (rz.ownerId === myId && nowMs - rz.lastTick >= 1150) {
      const rx = rz.r;
      const ry = rz.r * 0.28;
      for (const opp of enemies) {
        const feetY = opp.y + PLAYER_HALF_H;
        const inPuddle =
          Math.abs(opp.x - rz.x) <= rx &&
          feetY >= rz.y - ry &&
          opp.y <= rz.y + ry;
        if (inPuddle) {
          rz.lastTick = nowMs;
          const slipDir = (opp.vx || (opp.x >= rz.x ? 1 : -1)) >= 0 ? 1 : -1;
          net.emitRainSlipHit(opp.id, slipDir);
          break;
        }
      }
    }
  }

  // Interactive Cell Hazards & Power-Ups collision
  for (let i = state.cellPickups.length - 1; i >= 0; i--) {
    const cp = state.cellPickups[i];
    if (nowMs >= cp.expiresAt) {
      state.cellPickups.splice(i, 1);
      continue;
    }
    if (isAlive && !cp.claimed) {
      const cx = HEADER_W + cp.c * CELL_W + CELL_W / 2;
      const cy = HEADER_H + cp.r * CELL_H + CELL_H / 2;
      if (Math.abs(me.x - cx) < CELL_W * 0.65 && Math.abs(me.y - cy) < CELL_H * 1.1) {
        cp.claimed = true;
        net.emitClaimCellPickup(cp.id);
      }
    }
  }

  // Elemental Combos detection (Water+Fire = Steam, Air+Fire = Fire Tornado, Water+Earth = Mud)
  for (const rz of state.rainZones) {
    if (rz.ownerId === myId && !rz.comboTriggered) {
      for (const pool of state.lavaPools) {
        if (Math.hypot(rz.x - pool.x, rz.y - pool.y) < rz.r + pool.r) {
          rz.comboTriggered = true;
          net.emitElementalCombo({ type: 'steam', x: (rz.x + pool.x) / 2, y: (rz.y + pool.y) / 2 });
          break;
        }
      }
      if (!rz.comboTriggered) {
        for (const w of state.rockWalls) {
          const wx = w.x + w.w / 2;
          const wy = w.y + w.h / 2;
          if (Math.hypot(rz.x - wx, rz.y - wy) < rz.r + 65) {
            rz.comboTriggered = true;
            net.emitElementalCombo({ type: 'mud', x: rz.x, y: rz.y });
            break;
          }
        }
      }
    }
  }
  for (const cyc of state.cyclones) {
    if (cyc.ownerId === myId && !cyc.comboTriggered) {
      for (const pool of state.lavaPools) {
        if (Math.hypot(cyc.x - pool.x, cyc.y - pool.y) < cyc.r + pool.r) {
          cyc.comboTriggered = true;
          net.emitElementalCombo({ type: 'fire_tornado', x: cyc.x, y: cyc.y, vx: cyc.vx * 1.1, vy: cyc.vy });
          break;
        }
      }
    }
  }

  // Update active Elemental Combos
  for (let i = state.combos.length - 1; i >= 0; i--) {
    const cb = state.combos[i];
    if (nowMs >= cb.expiresAt) {
      state.combos.splice(i, 1);
      continue;
    }
    if (cb.type === 'fire_tornado') {
      cb.x += (cb.vx || 0) * dt;
      cb.y += (cb.vy || 0) * dt;
    }
    if (cb.ownerId === myId && nowMs - (cb.lastTick || 0) >= 850) {
      for (const opp of enemies) {
        if (Math.hypot(cb.x - opp.x, cb.y - opp.y) < cb.r + PLAYER_R) {
          cb.lastTick = nowMs;
          net.emitComboHit(opp.id, cb.type);
          break;
        }
      }
    }
  }

  // Sudden Death #N/A danger zone check
  if (isAlive && state.suddenDeathLevel > 0 && performance.now() >= (me.invulnUntil || 0)) {
    const sd = state.suddenDeathLevel;
    const minX = HEADER_W + sd * CELL_W;
    const maxX = HEADER_W + (COLS - sd) * CELL_W;
    const maxY = HEADER_H + (ROWS - sd) * CELL_H;
    if (me.x < minX || me.x > maxX || me.y > maxY) {
      if (nowMs - (state.lastSuddenDeathHitAt || 0) >= 1200) {
        state.lastSuddenDeathHitAt = nowMs;
        net.emitSuddenDeathHit();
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

  if (myId && isAlive && (nowMs - lastStateEmitAt >= STATE_SYNC_INTERVAL_MS)) {
    lastStateEmitAt = nowMs;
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
