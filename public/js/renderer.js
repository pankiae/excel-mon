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

  function drawSpiderFighter(p, color, tag) {
    // Formula-style web tether
    if (p.web) {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 4);
      ctx.lineTo(p.web.ax, p.web.ay);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = color;
      ctx.font = 'bold 10px Consolas, "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('*', p.web.ax, p.web.ay);
    }

    const vx = p.vx || 0;
    const vy = p.vy || 0;
    const absVx = Math.abs(vx);
    const absVy = Math.abs(vy);
    const speed = Math.hypot(vx, vy);
    const isMoving = speed > 20;
    const isClimbing = Boolean(p.climbing || p.wallCling) || (isMoving && absVy > absVx && absVy < 210);

    // Step cadence for walking vs climbing stairs/building
    const phase = isMoving ? Math.floor(performance.now() / (isClimbing ? 130 : 100)) % 2 : 0;

    // Furious symbol-style head
    let head = p.facing > 0 ? '[>>]' : '[<<]';
    if (!isMoving) head = '[><]';
    if (p.attacking) head = p.facing > 0 ? '{>>}' : '{<<}';

    let torso = '/#\\';
    let legs = '/ \\';
    let offsetX = 0;
    let offsetY = 0;

    if (p.attacking) {
      // Furious strike pose
      torso = p.facing > 0 ? '/#==>' : '<==#\\';
      legs = p.facing > 0 ? '/  \\' : '/  \\';
    } else if (p.web) {
      // Web-zipping pose
      torso = '\\#/';
      legs = '/ \\';
    } else if (isClimbing) {
      // Up/Down building & stair climbing animation (alternating hands & knees)
      if (phase === 0) {
        torso = '\\#|_';
        legs = ' /|';
        offsetX = -1.5;
        offsetY = -1;
      } else {
        torso = '_|#/' ;
        legs = '|\\ ';
        offsetX = 1.5;
        offsetY = 1;
      }
    } else if (isMoving) {
      // Horizontal floor-walking animation
      if (p.facing > 0) {
        torso = phase === 0 ? '/#=' : '\\#-';
        legs = phase === 0 ? '/ |' : '| \\';
      } else {
        torso = phase === 0 ? '=#\\' : '-#/';
        legs = phase === 0 ? '| \\' : '/ |';
      }
      offsetY = phase === 0 ? -1 : 0;
    }

    const drawX = p.x + offsetX;
    const drawY = p.y + offsetY;

    ctx.fillStyle = color;
    ctx.font = 'bold 12px Consolas, "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Draw 3-line furious symbol fighter
    ctx.fillText(head, drawX, drawY - 10);
    ctx.fillText(torso, drawX, drawY);
    ctx.fillText(legs, drawX, drawY + 10);

    // Formula-style player tag
    ctx.fillStyle = '#444444';
    ctx.font = '600 9.5px Consolas, "Courier New", monospace';
    ctx.fillText(`=${tag}`, drawX, drawY - 22);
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

    // 7. Web projectiles
    ctx.fillStyle = '#3c4043';
    for (const p of webProjectiles) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // 8. Players
    for (const p of Object.values(players)) {
      const playerState = p.id === myId ? me : p;
      drawSpiderFighter(playerState, p.slot === 1 ? '#d93025' : '#1a73e8', `P${p.slot}`);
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
