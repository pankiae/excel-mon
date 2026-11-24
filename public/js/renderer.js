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
    if (p.web) {
      ctx.strokeStyle = '#5f6368';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.web.ax, p.web.ay);
      ctx.stroke();

      ctx.fillStyle = '#1a73e8';
      ctx.beginPath();
      ctx.arc(p.web.ax, p.web.ay, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#202124';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    const eyeOffsetX = p.facing * 4.5;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(p.x + eyeOffsetX - 3, p.y - 2.5, 3.8, 2.3, -0.3, 0, Math.PI * 2);
    ctx.ellipse(p.x + eyeOffsetX + 3.5, p.y - 2.5, 3.8, 2.3, 0.3, 0, Math.PI * 2);
    ctx.fill();

    if (p.attacking) {
      ctx.strokeStyle = '#f9ab00';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(
        p.x + p.facing * 12,
        p.y,
        23,
        p.facing > 0 ? -0.9 : Math.PI - 0.9,
        p.facing > 0 ? 0.9 : Math.PI + 0.9
      );
      ctx.stroke();
    }

    ctx.fillStyle = '#202124';
    ctx.font = 'bold 10px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(tag, p.x, p.y - PLAYER_R - 7);
  }

  function render() {
    const { hoveredCell, players, myId, me, webProjectiles, hitEffects } = state;
    ctx.clearRect(0, 0, WORLD_W, WORLD_H);

    // 1. White sheet background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // 2. Thin spreadsheet gridlines
    ctx.strokeStyle = '#e1e3e1';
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

    // 3. Subtle #REF! bottom edge
    ctx.fillStyle = 'rgba(217, 48, 37, 0.06)';
    ctx.fillRect(HEADER_W, WORLD_H - 14, COLS * CELL_W, 14);
    ctx.fillStyle = '#c5221f';
    ctx.font = '500 10px "Roboto Mono", Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('#REF! (OUT OF BOUNDS)', HEADER_W + (COLS * CELL_W) / 2, WORLD_H - 7);

    // 4. Solid formatted Excel cells
    for (const b of blocks) {
      ctx.fillStyle = b.color;
      ctx.fillRect(b.x + 1, b.y + 1, b.w - 1, b.h - 1);

      ctx.strokeStyle = '#9aa0a6';
      ctx.lineWidth = 1;
      ctx.strokeRect(b.x + 0.5, b.y + 0.5, b.w, b.h);

      ctx.fillStyle = b.textColor;
      ctx.font = `${b.bold ? '600' : '400'} 11px Arial, sans-serif`;
      ctx.textBaseline = 'middle';
      if (b.align === 'right') {
        ctx.textAlign = 'right';
        ctx.fillText(b.label, b.x + b.w - 7, b.y + b.h / 2);
      } else {
        ctx.textAlign = 'left';
        ctx.fillText(b.label, b.x + 7, b.y + b.h / 2);
      }
    }

    // 5. Active hovered cell selection box + fill handle
    const hx = HEADER_W + hoveredCell.c * CELL_W;
    const hy = HEADER_H + hoveredCell.r * CELL_H;
    ctx.strokeStyle = '#1a73e8';
    ctx.lineWidth = 2;
    ctx.strokeRect(hx + 1, hy + 1, CELL_W - 1, CELL_H - 1);
    ctx.fillStyle = '#1a73e8';
    ctx.fillRect(hx + CELL_W - 4, hy + CELL_H - 4, 6, 6);

    // 6. Column & Row headers
    ctx.fillStyle = '#f8f9fa';
    ctx.fillRect(0, 0, WORLD_W, HEADER_H);
    ctx.fillRect(0, 0, HEADER_W, WORLD_H);

    ctx.fillStyle = '#d3e3fd';
    ctx.fillRect(HEADER_W + hoveredCell.c * CELL_W, 0, CELL_W, HEADER_H);
    ctx.fillRect(0, HEADER_H + hoveredCell.r * CELL_H, HEADER_W, CELL_H);

    ctx.strokeStyle = '#d2d4d6';
    ctx.lineWidth = 1;
    ctx.font = '500 11px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let c = 0; c < COLS; c++) {
      const x = HEADER_W + c * CELL_W;
      ctx.strokeRect(x + 0.5, 0.5, CELL_W, HEADER_H);
      ctx.fillStyle = c === hoveredCell.c ? '#0b57d0' : '#444746';
      ctx.fillText(String.fromCharCode(65 + c), x + CELL_W / 2, HEADER_H / 2);
    }
    for (let r = 0; r < ROWS; r++) {
      const y = HEADER_H + r * CELL_H;
      ctx.strokeRect(0.5, y + 0.5, HEADER_W, CELL_H);
      ctx.fillStyle = r === hoveredCell.r ? '#0b57d0' : '#444746';
      ctx.fillText(String(r + 1), HEADER_W / 2, y + CELL_H / 2);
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
