import {
  HEADER_W,
  HEADER_H,
  WORLD_W,
  WORLD_H,
  MOVE_ACCEL,
  MAX_MOVE_SPEED,
  PLAYER_R,
  blocks
} from './config.js';
import { state } from './state.js';

export function tryAttachWeb(tx, ty) {
  const { me } = state;
  // Allow anchoring web onto any cell inside the sheet
  if (tx < HEADER_W || tx > WORLD_W || ty < HEADER_H || ty > WORLD_H) return;

  const distToPlayer = Math.hypot(tx - me.x, ty - me.y);
  if (distToPlayer > 20 && distToPlayer < 560) {
    me.web = {
      ax: tx,
      ay: ty,
      len: Math.max(30, distToPlayer)
    };
  }
}

export function tryMelee(emitMeleeHit) {
  const { me, players, myId } = state;
  if (me.attackCooldown > 0) return;

  me.attacking = true;
  me.attackTimer = 0.18;
  me.attackCooldown = 0.38;

  const opp = Object.values(players).find(p => p.id !== myId);
  if (!opp) return;

  const dx = opp.x - me.x;
  const dy = opp.y - me.y;
  const dist = Math.hypot(dx, dy);

  if (dist < 64) {
    const speed = Math.hypot(me.vx, me.vy);
    const isSwingKick = Boolean(me.web) || speed > 300;
    const damage = isSwingKick ? 18 : 11;
    const angle = Math.atan2(dy, dx);
    const knock = isSwingKick ? 440 : 260;

    emitMeleeHit({
      targetId: opp.id,
      damage,
      kx: Math.cos(angle) * knock,
      ky: Math.sin(angle) * knock,
      isSwingKick
    });
  }
}

export function tryWebShot(emitFireWebShot) {
  const { me, mouse, webProjectiles } = state;
  if (me.webShotCooldown > 0) return;
  me.webShotCooldown = 1.1;

  const angle = Math.atan2(mouse.y - me.y, mouse.x - me.x);
  const speed = 720;
  const proj = {
    x: me.x + Math.cos(angle) * 20,
    y: me.y + Math.sin(angle) * 20,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    life: 1.2
  };
  webProjectiles.push({ ...proj, fromMe: true });
  emitFireWebShot(proj);
}

export function updatePhysics(dt, net) {
  if (state.roundOver) return;

  const { me, keys, players, myId, webProjectiles, hitEffects } = state;
  const isWebbed = performance.now() < me.webbedUntil;
  const speedMult = isWebbed ? 0.45 : 1;

  if (me.attackTimer > 0) {
    me.attackTimer -= dt;
    if (me.attackTimer <= 0) me.attacking = false;
  }
  if (me.attackCooldown > 0) me.attackCooldown -= dt;
  if (me.webShotCooldown > 0) me.webShotCooldown -= dt;

  // Free 4-directional movement (zero gravity)
  let ax = 0;
  let ay = 0;
  if (keys['a'] || keys['arrowleft']) {
    ax -= 1;
    me.facing = -1;
  }
  if (keys['d'] || keys['arrowright']) {
    ax += 1;
    me.facing = 1;
  }
  if (keys['w'] || keys['arrowup']) ay -= 1;
  if (keys['s'] || keys['arrowdown']) ay += 1;

  if (ax !== 0 || ay !== 0) {
    const len = Math.hypot(ax, ay);
    me.vx += (ax / len) * MOVE_ACCEL * speedMult * dt;
    me.vy += (ay / len) * MOVE_ACCEL * speedMult * dt;
  } else {
    // Smooth damping when no movement keys are pressed
    const drag = Math.pow(0.0008, dt);
    me.vx *= drag;
    me.vy *= drag;
  }

  // Pull toward web anchor if holding web
  if (me.web) {
    const dx = me.web.ax - me.x;
    const dy = me.web.ay - me.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 18) {
      me.vx += (dx / dist) * 1600 * dt;
      me.vy += (dy / dist) * 1600 * dt;
    } else {
      me.web = null;
    }
  } else {
    // Clamp normal movement speed
    const speed = Math.hypot(me.vx, me.vy);
    const maxSpd = MAX_MOVE_SPEED * speedMult;
    if (speed > maxSpd) {
      me.vx = (me.vx / speed) * maxSpd;
      me.vy = (me.vy / speed) * maxSpd;
    }
  }

  me.x += me.vx * dt;
  me.y += me.vy * dt;

  // Keep inside all 4 sheet boundaries
  if (me.x < HEADER_W + PLAYER_R) {
    me.x = HEADER_W + PLAYER_R;
    me.vx = 0;
  }
  if (me.x > WORLD_W - PLAYER_R) {
    me.x = WORLD_W - PLAYER_R;
    me.vx = 0;
  }
  if (me.y < HEADER_H + PLAYER_R) {
    me.y = HEADER_H + PLAYER_R;
    me.vy = 0;
  }
  if (me.y > WORLD_H - PLAYER_R) {
    me.y = WORLD_H - PLAYER_R;
    me.vy = 0;
  }

  // Projectiles
  const opp = Object.values(players).find(p => p.id !== myId);
  for (let i = webProjectiles.length - 1; i >= 0; i--) {
    const p = webProjectiles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;

    let remove = p.life <= 0 || p.x < HEADER_W || p.x > WORLD_W || p.y < HEADER_H || p.y > WORLD_H;

    if (!remove) {
      for (const b of blocks) {
        if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
          remove = true;
          break;
        }
      }
    }

    if (!remove && p.fromMe && opp) {
      if (Math.hypot(p.x - opp.x, p.y - opp.y) < PLAYER_R + 8) {
        net.emitWebShotHit(opp.id);
        remove = true;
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
      wallCling: 0,
      attacking: me.attacking
    });
  }
}
