import {
  COLS,
  ROWS,
  HEADER_W,
  HEADER_H,
  CELL_W,
  CELL_H,
  WORLD_W,
  WORLD_H,
  PLAYER_R,
  blocks
} from './config.js';
import { state } from './state.js';
import { renderStudyPlan } from './bossMode.js';

export function createRenderer(canvas, viewport) {
  const ctx = canvas.getContext('2d');

  function resizeCanvas() {
    const vw = viewport.clientWidth;
    const vh = viewport.clientHeight;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.floor(vw * dpr);
    canvas.height = Math.floor(vh * dpr);
    ctx.setTransform((vw / WORLD_W) * dpr, 0, 0, (vh / WORLD_H) * dpr, 0, 0);
  }

  function drawSpiderFighter(p, color, tag, isOpponent) {
    const vx = p.vx || 0;
    const vy = p.vy || 0;
    const absVx = Math.abs(vx);
    const absVy = Math.abs(vy);
    const speed = Math.hypot(vx, vy);
    const dir = p.facing >= 0 ? 1 : -1;
    const isMoving = speed > 18;
    const isClimbing = Boolean(p.climbing || p.wallCling);
    const isAirborne = !isClimbing && absVy > 25;
    const t = performance.now() / 1000;

    // Web tether (drawn from hand)
    if (p.web) {
      ctx.save();
      ctx.strokeStyle = '#5f6368';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(p.x + dir * 6, p.y - 4);
      ctx.lineTo(p.web.ax, p.web.ay);
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(p.web.ax, p.web.ay, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Alan Becker stick figure proportions — 2 cell rows tall (42px), thicker bold strokes
    const feetY = p.y + 21;
    const hipY = p.y + 4;
    const shoulderY = p.y - 8;
    const headR = 6.2;

    // Dynamic lean into horizontal velocity
    const lean = isClimbing ? 0 : Math.max(-7, Math.min(7, vx * 0.02));
    const hipX = p.x;
    const shoulderX = p.x + lean;
    const headX = shoulderX + lean * 0.35;
    const headY = shoulderY - headR - 2;

    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const drawLimb = (x1, y1, mx, my, x2, y2) => {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(mx, my);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    };

    if (p.attacking) {
      // Alan Becker martial-arts flying punch / kick with motion arc
      ctx.beginPath();
      ctx.moveTo(hipX, hipY);
      ctx.lineTo(shoulderX + dir * 3, shoulderY);
      ctx.stroke();

      // Punching arm extended forward + back balance arm
      drawLimb(shoulderX + dir * 3, shoulderY, shoulderX + dir * 13, shoulderY - 1, shoulderX + dir * 24, shoulderY - 2);
      drawLimb(shoulderX + dir * 3, shoulderY, shoulderX - dir * 7, shoulderY + 4, shoulderX - dir * 13, shoulderY + 2);

      // Dynamic martial-arts stance legs
      drawLimb(hipX, hipY, hipX + dir * 9, hipY + 8, hipX + dir * 15, feetY);
      drawLimb(hipX, hipY, hipX - dir * 8, hipY + 9, hipX - dir * 13, feetY);

      // Crisp impact motion smear
      ctx.strokeStyle = '#f9ab00';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(shoulderX + dir * 15, shoulderY - 1, 13, dir > 0 ? -0.9 : Math.PI - 0.9, dir > 0 ? 0.9 : Math.PI + 0.9);
      ctx.stroke();
      ctx.strokeStyle = color;
      ctx.lineWidth = 4.2;
    } else if (isClimbing) {
      // Building / stair climbing animation (alternating reaching arms & stepping knees)
      const c = Math.sin(t * 14);
      ctx.beginPath();
      ctx.moveTo(hipX, hipY);
      ctx.lineTo(shoulderX, shoulderY);
      ctx.stroke();

      // Left & right arms reaching up alternately
      drawLimb(shoulderX, shoulderY, shoulderX - 9, shoulderY - 3 + c * 4, shoulderX - 8, shoulderY - 12 + c * 6);
      drawLimb(shoulderX, shoulderY, shoulderX + 9, shoulderY - 3 - c * 4, shoulderX + 8, shoulderY - 12 - c * 6);

      // Left & right legs stepping up/down alternately
      drawLimb(hipX, hipY, hipX - 8, hipY + 6 - c * 4, hipX - 5, feetY - Math.max(0, c * 7));
      drawLimb(hipX, hipY, hipX + 8, hipY + 6 + c * 4, hipX + 5, feetY - Math.max(0, -c * 7));
    } else if (isAirborne) {
      // Airborne jump-up / jump-drop / web-zip pose
      ctx.beginPath();
      ctx.moveTo(hipX, hipY);
      ctx.lineTo(shoulderX, shoulderY);
      ctx.stroke();

      if (p.web) {
        const ang = Math.atan2(p.web.ay - shoulderY, p.web.ax - shoulderX);
        drawLimb(shoulderX, shoulderY, shoulderX + Math.cos(ang) * 10, shoulderY + Math.sin(ang) * 10, shoulderX + Math.cos(ang) * 19, shoulderY + Math.sin(ang) * 19);
        drawLimb(shoulderX, shoulderY, shoulderX - dir * 7, shoulderY + 6, shoulderX - dir * 12, shoulderY + 12);
        drawLimb(hipX, hipY, hipX + dir * 8, hipY + 6, hipX + dir * 3, hipY + 15);
        drawLimb(hipX, hipY, hipX - dir * 6, hipY + 8, hipX - dir * 10, hipY + 13);
      } else if (vy < 0) {
        // Rising leap pose: lead arm reaching up-forward, lead knee tucked high, trail leg extended
        drawLimb(shoulderX, shoulderY, shoulderX + dir * 8, shoulderY - 7, shoulderX + dir * 12, shoulderY - 15);
        drawLimb(shoulderX, shoulderY, shoulderX - dir * 7, shoulderY + 2, shoulderX - dir * 11, shoulderY + 7);
        drawLimb(hipX, hipY, hipX + dir * 10, hipY + 3, hipX + dir * 6, hipY + 12);
        drawLimb(hipX, hipY, hipX - dir * 5, hipY + 9, hipX - dir * 10, hipY + 17);
      } else {
        // Falling / diagonal jump-drop pose: arms up for balance, legs reaching down to land
        drawLimb(shoulderX, shoulderY, shoulderX + dir * 8, shoulderY - 5, shoulderX + dir * 13, shoulderY - 11);
        drawLimb(shoulderX, shoulderY, shoulderX - dir * 8, shoulderY - 5, shoulderX - dir * 13, shoulderY - 11);
        drawLimb(hipX, hipY, hipX + dir * 6, hipY + 8, hipX + dir * 9, feetY);
        drawLimb(hipX, hipY, hipX - dir * 5, hipY + 9, hipX - dir * 7, feetY - 2);
      }
    } else if (isMoving && absVx > 15) {
      // Fluid Alan Becker horizontal sprint / walk cycle
      const s = Math.sin(t * 16);
      const bob = Math.abs(Math.cos(t * 16)) * -2.5;
      ctx.beginPath();
      ctx.moveTo(hipX, hipY + bob);
      ctx.lineTo(shoulderX, shoulderY + bob);
      ctx.stroke();

      // Pumping arms
      drawLimb(shoulderX, shoulderY + bob, shoulderX + s * 9, shoulderY + 6 + bob, shoulderX + s * 13 + dir * 3, shoulderY + 3 + bob);
      drawLimb(shoulderX, shoulderY + bob, shoulderX - s * 9, shoulderY + 6 + bob, shoulderX - s * 13 + dir * 3, shoulderY + 3 + bob);

      // Striding legs (feet plant cleanly at feetY)
      drawLimb(hipX, hipY + bob, hipX + s * 9 + dir * 3, hipY + 9 + bob, hipX + s * 13, feetY);
      drawLimb(hipX, hipY + bob, hipX - s * 9 + dir * 3, hipY + 9 + bob, hipX - s * 13, feetY);
    } else {
      // Ready fighting idle stance (subtle breathing)
      const breathe = Math.sin(t * 4) * 1.0;
      ctx.beginPath();
      ctx.moveTo(hipX, hipY);
      ctx.lineTo(shoulderX, shoulderY + breathe);
      ctx.stroke();

      // Guarded fighter arms
      drawLimb(shoulderX, shoulderY + breathe, shoulderX + dir * 8, shoulderY + 6 + breathe, shoulderX + dir * 12, shoulderY + 2 + breathe);
      drawLimb(shoulderX, shoulderY + breathe, shoulderX - dir * 6, shoulderY + 6 + breathe, shoulderX - dir * 3, shoulderY + 3 + breathe);

      // Planted feet on the cell base
      drawLimb(hipX, hipY, hipX + 6, hipY + 9, hipX + 8, feetY);
      drawLimb(hipX, hipY, hipX - 6, hipY + 9, hipX - 8, feetY);
    }

    // Iconic Alan Becker hollow-ring head (The Second Coming / Chosen One style)
    ctx.beginPath();
    ctx.arc(headX, headY, headR, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.stroke();

    // Compact Alan Becker-style Crossbow with pull-back, snap-release, and arrow reload animation
    if (!isClimbing && !p.web && !p.attacking) {
      const pull = p.bowPull || 0;
      const release = p.bowRelease || 0;
      const reload = p.reloadProgress ?? 1;
      const isReloading = reload < 1;
      const aimAngle = !isOpponent
        ? Math.atan2(state.mouse.y - shoulderY, state.mouse.x - shoulderX)
        : (dir > 0 ? 0 : Math.PI);

      // Slight recoil kick backward on release
      const recoil = release * 4.5;
      const handX = shoulderX + Math.cos(aimAngle) * (10 - recoil);
      const handY = shoulderY + Math.sin(aimAngle) * (10 - recoil);

      // Reload animation: back hand reaches behind shoulder (0..0.5) then slots arrow onto rail (0.5..1)
      if (isReloading) {
        const quiverX = shoulderX - dir * 10;
        const quiverY = shoulderY - 8;
        const railX = handX + Math.cos(aimAngle) * 2;
        const railY = handY + Math.sin(aimAngle) * 2;

        let loadHandX;
        let loadHandY;
        if (reload < 0.5) {
          const u = reload / 0.5;
          loadHandX = shoulderX + (quiverX - shoulderX) * u;
          loadHandY = shoulderY + (quiverY - shoulderY) * u;
        } else {
          const u = (reload - 0.5) / 0.5;
          loadHandX = quiverX + (railX - quiverX) * u;
          loadHandY = quiverY + (railY - quiverY) * u;
        }

        // Back arm reaching for & loading the arrow
        ctx.strokeStyle = color;
        ctx.lineWidth = 3.6;
        ctx.beginPath();
        ctx.moveTo(shoulderX, shoulderY);
        ctx.lineTo(loadHandX, loadHandY);
        ctx.stroke();

        // Draw the arrow in the reloading hand on the way to the crossbow
        if (reload >= 0.4) {
          ctx.save();
          ctx.translate(loadHandX, loadHandY);
          ctx.rotate(aimAngle);
          ctx.strokeStyle = '#3c4043';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-6, 0);
          ctx.lineTo(9, 0);
          ctx.stroke();
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.moveTo(13, 0);
          ctx.lineTo(7, -2.8);
          ctx.lineTo(7, 2.8);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      } else if (pull > 0.05) {
        // Draw back hand pulling the bowstring when charging
        const pullDist = 2 - pull * 9;
        const stringHandX = handX + Math.cos(aimAngle) * pullDist;
        const stringHandY = handY + Math.sin(aimAngle) * pullDist;
        ctx.strokeStyle = color;
        ctx.lineWidth = 3.6;
        ctx.beginPath();
        ctx.moveTo(shoulderX, shoulderY);
        ctx.lineTo(stringHandX, stringHandY);
        ctx.stroke();
      }

      ctx.save();
      ctx.translate(handX, handY);
      ctx.rotate(aimAngle);

      // Crossbow stock
      ctx.strokeStyle = '#5c4033';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-5, 0);
      ctx.lineTo(13, 0);
      ctx.stroke();

      // Curved bow limbs (flex slightly inward as string is pulled)
      const limbFlex = pull * 2.4;
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2.3;
      ctx.beginPath();
      ctx.moveTo(8 - limbFlex, -8.5 + limbFlex * 0.4);
      ctx.quadraticCurveTo(13.5, 0, 8 - limbFlex, 8.5 - limbFlex * 0.4);
      ctx.stroke();

      // Bowstring: pulls back into a sharp V on pull, snaps forward on release
      const stringX = pull > 0 ? (3 - pull * 9) : (5 + release * 4);
      ctx.strokeStyle = pull > 0.5 ? '#f59e0b' : '#94a3b8';
      ctx.lineWidth = pull > 0.5 ? 1.5 : 1.1;
      ctx.beginPath();
      ctx.moveTo(8 - limbFlex, -8.5 + limbFlex * 0.4);
      ctx.lineTo(stringX, 0);
      ctx.lineTo(8 - limbFlex, 8.5 - limbFlex * 0.4);
      ctx.stroke();

      // Loaded bolt resting on rail while pulling back
      if (pull > 0.05) {
        ctx.strokeStyle = '#3c4043';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(stringX, 0);
        ctx.lineTo(stringX + 16, 0);
        ctx.stroke();

        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(stringX + 20, 0);
        ctx.lineTo(stringX + 14, -3);
        ctx.lineTo(stringX + 14, 3);
        ctx.closePath();
        ctx.fill();
      }

      ctx.restore();
    }

    // Overhead floating health bar for the opponent (travels with them)
    if (isOpponent) {
      const hpPct = Math.max(0, Math.min(1, (p.hp ?? 100) / 100));
      const barW = 36;
      const barH = 5;
      const barX = headX - barW / 2;
      const barY = headY - 16;

      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.fillRect(barX - 1, barY - 1, barW + 2, barH + 2);

      ctx.fillStyle = hpPct > 0.5 ? '#22c55e' : hpPct > 0.25 ? '#f59e0b' : '#ef4444';
      ctx.fillRect(barX, barY, barW * hpPct, barH);
    }

    // Subtle player label above head (or above health bar for opponent)
    ctx.fillStyle = '#444444';
    ctx.font = 'bold 10px Consolas, "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tag, headX, isOpponent ? headY - 23 : headY - 12);

    ctx.restore();
  }

  function render() {
    const { hoveredCell, players, myId, me, webProjectiles, hitEffects } = state;
    ctx.clearRect(0, 0, WORLD_W, WORLD_H);

    // 1. White sheet background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // 2. Authentic Office Excel thin gridlines (#d4d4d4)
    ctx.strokeStyle = '#d4d4d4';
    ctx.lineWidth = 1;
    for (let c = 0; c <= COLS; c++) {
      const x = HEADER_W + c * CELL_W + 0.5;
      ctx.beginPath();
      ctx.moveTo(x, HEADER_H);
      ctx.lineTo(x, WORLD_H);
      ctx.stroke();
    }
    for (let r = 0; r <= ROWS; r++) {
      const y = HEADER_H + r * CELL_H + 0.5;
      ctx.beginPath();
      ctx.moveTo(HEADER_W, y);
      ctx.lineTo(WORLD_W, y);
      ctx.stroke();
    }

    // 3. Solid formatted Excel cells (if any)
    for (const b of blocks) {
      ctx.fillStyle = b.color;
      ctx.fillRect(b.x + 1, b.y + 1, b.w - 1, b.h - 1);

      ctx.strokeStyle = '#bfbfbf';
      ctx.lineWidth = 1;
      ctx.strokeRect(b.x + 0.5, b.y + 0.5, b.w, b.h);

      ctx.fillStyle = b.textColor;
      ctx.font = `${b.bold ? '600' : '400'} 10.5px Calibri, "Segoe UI", Arial, sans-serif`;
      ctx.textBaseline = 'middle';
      if (b.align === 'right') {
        ctx.textAlign = 'right';
        ctx.fillText(b.label, b.x + b.w - 4, b.y + b.h / 2 + 0.5);
      } else {
        ctx.textAlign = 'left';
        ctx.fillText(b.label, b.x + 4, b.y + b.h / 2 + 0.5);
      }
    }

    // 5. Active hovered cell selection box (Excel green #107c41 + fill handle)
    const hx = HEADER_W + hoveredCell.c * CELL_W;
    const hy = HEADER_H + hoveredCell.r * CELL_H;
    ctx.strokeStyle = '#107c41';
    ctx.lineWidth = 2;
    ctx.strokeRect(hx + 1, hy + 1, CELL_W - 1, CELL_H - 1);
    ctx.fillStyle = '#107c41';
    ctx.fillRect(hx + CELL_W - 3, hy + CELL_H - 3, 5, 5);

    // 6. Column & Row headers (Microsoft 365 Excel style)
    ctx.fillStyle = '#f3f3f3';
    ctx.fillRect(0, 0, WORLD_W, HEADER_H);
    ctx.fillRect(0, 0, HEADER_W, WORLD_H);

    ctx.fillStyle = '#d3f0e0';
    ctx.fillRect(HEADER_W + hoveredCell.c * CELL_W, 0, CELL_W, HEADER_H);
    ctx.fillRect(0, HEADER_H + hoveredCell.r * CELL_H, HEADER_W, CELL_H);

    ctx.strokeStyle = '#d4d4d4';
    ctx.lineWidth = 1;
    ctx.font = '400 11px Calibri, "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let c = 0; c < COLS; c++) {
      const x = HEADER_W + c * CELL_W;
      ctx.strokeRect(x + 0.5, 0.5, CELL_W, HEADER_H);
      ctx.fillStyle = c === hoveredCell.c ? '#107c41' : '#444444';
      ctx.fillText(String.fromCharCode(65 + c), x + CELL_W / 2, HEADER_H / 2 + 0.5);
    }
    for (let r = 0; r < ROWS; r++) {
      const y = HEADER_H + r * CELL_H;
      ctx.strokeRect(0.5, y + 0.5, HEADER_W, CELL_H);
      ctx.fillStyle = r === hoveredCell.r ? '#107c41' : '#444444';
      ctx.fillText(String(r + 1), HEADER_W / 2, y + CELL_H / 2 + 0.5);
    }

    // Top-left select-all corner
    ctx.fillStyle = '#f8f9fa';
    ctx.fillRect(0, 0, HEADER_W, HEADER_H);
    ctx.strokeRect(0.5, 0.5, HEADER_W, HEADER_H);
    ctx.fillStyle = '#c4c7c5';
    ctx.beginPath();
    ctx.moveTo(HEADER_W - 4, HEADER_H - 4);
    ctx.lineTo(HEADER_W - 13, HEADER_H - 4);
    ctx.lineTo(HEADER_W - 4, HEADER_H - 13);
    ctx.closePath();
    ctx.fill();

    // 7. Boss Mode (Esc): render AI Study Plan tables instead of avatars & projectiles
    if (state.bossMode) {
      renderStudyPlan(ctx);
      return;
    }

    // 7. Crossbow bolts (arrows) in flight
    for (const p of webProjectiles) {
      const ang = Math.atan2(p.vy, p.vx);
      const boltColor = p.team === 'B' ? '#1a73e8' : p.team === 'A' ? '#d93025' : (state.myTeam === 'A' ? '#d93025' : '#1a73e8');

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(ang);

      // Shaft
      ctx.strokeStyle = '#3c4043';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-12, 0);
      ctx.lineTo(8, 0);
      ctx.stroke();

      // Sharp arrowhead
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.moveTo(13, 0);
      ctx.lineTo(6, -3.5);
      ctx.lineTo(6, 3.5);
      ctx.closePath();
      ctx.fill();

      // Fletching feathers (team-colored)
      ctx.strokeStyle = boltColor;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-9, 0);
      ctx.lineTo(-14, -3.5);
      ctx.moveTo(-9, 0);
      ctx.lineTo(-14, 3.5);
      ctx.stroke();

      ctx.restore();
    }

    // 8. Players (Team A = Red, Team B = Blue; overhead HP bar for all enemies)
    const isIntro = state.phase === 'intro';
    const ease = 1 - Math.pow(1 - Math.min(1, state.introProgress), 3);

    for (const p of Object.values(players)) {
      const isMe = p.id === myId;
      const playerState = isMe ? me : p;
      if ((playerState.hp ?? 100) <= 0) continue;
      const isEnemy = p.team !== state.myTeam;
      const color = p.team === 'A' ? '#d93025' : '#1a73e8';

      if (isIntro) {
        // Dramatic fighter entry: sprint in from left (Team A) or right (Team B) with special emote!
        const startX = p.team === 'A' ? HEADER_W - 20 : WORLD_W + 20;
        const entryX = startX + (p.x - startX) * ease;
        const entryVx = ease < 0.95 ? (p.team === 'A' ? 280 : -280) : 0;
        const entryState = {
          ...playerState,
          x: entryX,
          y: p.y,
          vx: entryVx,
          vy: 0,
          facing: p.team === 'A' ? 1 : -1,
          attacking: ease >= 0.92
        };
        drawSpiderFighter(entryState, color, p.name || `Team ${p.team}`, false);

        // Special fighter entry emote bubble
        if (p.emote) {
          ctx.save();
          ctx.font = 'bold 11px "Segoe UI", Arial, sans-serif';
          const tw = ctx.measureText(p.emote).width + 14;
          const bx = entryX - tw / 2;
          const by = p.y - 54;
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = color;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.roundRect(bx, by, tw, 20, 6);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = color;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(p.emote, entryX, by + 10);
          ctx.restore();
        }
      } else {
        drawSpiderFighter(playerState, color, p.name || `Team ${p.team}`, isEnemy);
      }
    }

    // Center "VS" banner during fighter entry
    if (isIntro) {
      ctx.save();
      ctx.fillStyle = 'rgba(16, 124, 65, 0.92)';
      ctx.font = '900 42px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(state.introProgress < 0.8 ? 'TEAM A  VS  TEAM B' : 'READY...', WORLD_W / 2, WORLD_H / 2);
      ctx.restore();
    }

    // 9. Floating hit text
    for (const fx of hitEffects) {
      ctx.fillStyle = fx.color;
      ctx.font = 'bold 13px "Roboto Mono", Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(fx.text, fx.x, fx.y - 20);
    }
  }

  return { resizeCanvas, render };
}
