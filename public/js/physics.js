import {
  HEADER_W,
  HEADER_H,
  WORLD_W,
  WORLD_H,
  GRAVITY,
  MOVE_ACCEL,
  MAX_RUN_SPEED,
  JUMP_SPEED,
  WALL_SLIDE_MAX,
  PLAYER_R,
  blocks
} from './config.js';
import { state } from './state.js';

export function tryJump() {
  const { me } = state;
  if (me.web) {
    me.web = null;
    me.vy = Math.min(me.vy, -380);
    return;
  }
  if (me.onGround) {
    me.vy = JUMP_SPEED;
    me.onGround = false;
  } else if (me.wallCling !== 0) {
    me.vy = JUMP_SPEED * 0.95;
    me.vx = -me.wallCling * 380;
    me.facing = -me.wallCling;
    me.wallCling = 0;
  }
}

export function tryAttachWeb(tx, ty) {
  const { me } = state;
  let best = null;
  let bestDist = 115;

  for (const b of blocks) {
    const cx = Math.max(b.x, Math.min(tx, b.x + b.w));
    const cy = Math.max(b.y, Math.min(ty, b.y + b.h));
    const d = Math.hypot(cx - tx, cy - ty);
    if (d < bestDist) {
      bestDist = d;
      best = { x: cx, y: cy };
    }
  }

  if (best) {
    const distToPlayer = Math.hypot(best.x - me.x, best.y - me.y);
    if (distToPlayer > 25 && distToPlayer < 540) {
      me.web = {
        ax: best.x,
        ay: best.y,
        len: Math.max(45, distToPlayer * 0.92)
      };
    }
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
    const isSwingKick = Boolean(me.web) || speed > 320;
    const damage = isSwingKick ? 18 : 11;
    const dir = dx >= 0 ? 1 : -1;
    emitMeleeHit({
      targetId: opp.id,
      damage,
      kx: dir * (isSwingKick ? 460 : 280),
      ky: isSwingKick ? -320 : -200,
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

  const moveLeft = keys['a'] || keys['arrowleft'];
  const moveRight = keys['d'] || keys['arrowright'];

  if (moveLeft) {
    me.vx -= MOVE_ACCEL * speedMult * dt;
    me.facing = -1;
  } else if (moveRight) {
    me.vx += MOVE_ACCEL * speedMult * dt;
    me.facing = 1;
  } else if (me.onGround) {
    me.vx *= Math.pow(0.001, dt);
  }

  if (!me.web) {
    me.vx = Math.max(-MAX_RUN_SPEED * speedMult, Math.min(MAX_RUN_SPEED * speedMult, me.vx));
  }

  me.vy += GRAVITY * dt;
  if (me.wallCling !== 0 && me.vy > WALL_SLIDE_MAX) {
    me.vy = WALL_SLIDE_MAX;
  }

  me.x += me.vx * dt;
  me.y += me.vy * dt;

  // Web pendulum constraint
  if (me.web) {
    const dx = me.x - me.web.ax;
    const dy = me.y - me.web.ay;
    const dist = Math.hypot(dx, dy);
    if (dist > me.web.len && dist > 0.001) {
      const nx = dx / dist;
      const ny = dy / dist;
      me.x = me.web.ax + nx * me.web.len;
      me.y = me.web.ay + ny * me.web.len;
      const radialVel = me.vx * nx + me.vy * ny;
      if (radialVel > 0) {
        me.vx -= radialVel * nx;
        me.vy -= radialVel * ny;
      }
      if (keys['w'] || keys['arrowup']) {
        me.web.len = Math.max(40, me.web.len - 180 * dt);
      }
    }
  }

  // Solid cell collisions
  me.onGround = false;
  me.wallCling = 0;

  for (const b of blocks) {
    const closestX = Math.max(b.x, Math.min(me.x, b.x + b.w));
    const closestY = Math.max(b.y, Math.min(me.y, b.y + b.h));
    const dx = me.x - closestX;
    const dy = me.y - closestY;
    const distSq = dx * dx + dy * dy;

    if (distSq < PLAYER_R * PLAYER_R) {
      const dist = Math.sqrt(distSq) || 0.001;
      const overlap = PLAYER_R - dist;
      const nx = dx / dist;
      const ny = dy / dist;

      me.x += nx * overlap;
      me.y += ny * overlap;

      if (ny < -0.6) {
        me.onGround = true;
        if (me.vy > 0) me.vy = 0;
      } else if (ny > 0.6) {
        if (me.vy < 0) me.vy = 0;
      } else if (Math.abs(nx) > 0.6) {
        me.vx = 0;
        if (!me.onGround) {
          me.wallCling = nx > 0 ? -1 : 1;
        }
      }
    }
  }

  // Arena bounds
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
    if (me.vy < 0) me.vy = 0;
  }

  if (me.y > WORLD_H + 30) {
    net.emitRingOut();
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
      wallCling: me.wallCling,
      attacking: me.attacking
    });
  }
}
