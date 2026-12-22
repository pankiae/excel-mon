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
  blocks,
  MAPS
} from './config.js';
import { state } from './state.js';
import { renderStudyPlan } from './bossMode.js';

export function createRenderer(canvas, viewport) {
  const ctx = canvas.getContext('2d');
  let viewScale = 1;
  let offsetX = 0;
  let offsetY = 0;
  let currentDpr = window.devicePixelRatio || 1;

  function resizeCanvas() {
    const vw = Math.max(1, viewport.clientWidth);
    const vh = Math.max(1, viewport.clientHeight);
    currentDpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(vw * currentDpr);
    canvas.height = Math.round(vh * currentDpr);

    // Uniform aspect-ratio-preserving scale so every screen has identical proportions
    viewScale = Math.min(vw / WORLD_W, vh / WORLD_H);
    offsetX = (vw - WORLD_W * viewScale) / 2;
    offsetY = (vh - WORLD_H * viewScale) / 2;
  }

  function screenToWorld(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const localX = clientX - rect.left;
    const localY = clientY - rect.top;
    return {
      x: (localX - offsetX) / viewScale,
      y: (localY - offsetY) / viewScale
    };
  }

  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => resizeCanvas());
    ro.observe(viewport);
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
    const el = p.element || state.myElement || 'fire';
    const style = p.style || state.myStyle || 'striker';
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
    // Scale character up slightly (~1.22x) anchored at feet so feet stay planted on cell base
    ctx.translate(p.x, feetY);
    ctx.scale(1.22, 1.22);
    ctx.translate(-p.x, -feetY);

    // If caught in an Air Cyclone, spin the fighter rapidly for 3s!
    const isSpun = p.spunUntil && performance.now() < p.spunUntil;
    const isKnockedDown = p.knockdownUntil && performance.now() < p.knockdownUntil;
    const isSlipping = p.slippingUntil && performance.now() < p.slippingUntil;
    if (isSpun) {
      ctx.translate(p.x, p.y);
      ctx.rotate(t * 16);
      ctx.translate(-p.x, -p.y);
    } else if (isKnockedDown) {
      // Slipped and settled flat on the ground for 1s!
      ctx.translate(p.x, feetY - 4);
      ctx.rotate(-dir * (Math.PI / 2));
      ctx.translate(-p.x, -(feetY - 4));
    } else if (isSlipping) {
      // Classic wet-floor slip lean backward with wobble
      const wobble = Math.sin(t * 22) * 0.1;
      ctx.translate(p.x, feetY);
      ctx.rotate(-dir * 0.34 + wobble);
      ctx.translate(-p.x, -feetY);
    }
    let drawColor = (p.hitFlash && p.hitFlash > 0) ? '#ffffff' : color;
    if (!(p.hitFlash && p.hitFlash > 0)) {
      if (el === 'fire') {
        const fireGrad = ctx.createLinearGradient(p.x, headY - headR, p.x, feetY);
        fireGrad.addColorStop(0, '#c2410c');   // Top: deep crimson-orange
        fireGrad.addColorStop(0.5, '#f97316'); // Mid: blazing orange
        fireGrad.addColorStop(1, '#fde047');   // Bottom: bright flame gold
        drawColor = fireGrad;
      } else if (el === 'water') {
        const waterGrad = ctx.createLinearGradient(p.x, headY - headR, p.x, feetY);
        waterGrad.addColorStop(0, '#075985');   // Top: deep ocean blue
        waterGrad.addColorStop(0.5, '#0284c7'); // Mid: bright aqua
        waterGrad.addColorStop(1, '#bae6fd');   // Bottom: light ice blue
        drawColor = waterGrad;
      } else if (el === 'earth') {
        drawColor = '#475569';
      } else if (el === 'air') {
        const airGrad = ctx.createLinearGradient(p.x, headY - headR, p.x, feetY);
        airGrad.addColorStop(0, '#1e293b');   // Top: dark grey
        airGrad.addColorStop(0.5, '#64748b'); // Mid: slate grey
        airGrad.addColorStop(1, '#e2e8f0');   // Bottom: light grey
        drawColor = airGrad;
      }
    }
    const baseLineW = (style === 'sentinel' ? 5.0 : 4.2) + (el === 'earth' ? 0.9 : 0);
    ctx.strokeStyle = drawColor;
    ctx.fillStyle = drawColor;
    ctx.lineWidth = baseLineW;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Fantastic Four "Human Torch" blazing full-body glow & rising ember sparks
    if (el === 'fire') {
      ctx.shadowColor = '#f97316';
      ctx.shadowBlur = 14;

      // Subtle rising ember sparks drifting off the body
      ctx.save();
      ctx.shadowBlur = 0;
      for (let e = 0; e < 5; e++) {
        const eu = (t * 2.4 + e * 0.2) % 1;
        const ex = p.x + Math.sin(t * 8 + e * 2.6) * 9 - vx * 0.02 * eu;
        const ey = feetY - eu * 48;
        ctx.fillStyle = e % 2 === 0 ? `rgba(253, 224, 71, ${1 - eu})` : `rgba(249, 115, 22, ${1 - eu})`;
        ctx.beginPath();
        ctx.arc(ex, ey, 1.9 * (1 - eu * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (el === 'water') {
      // Living Water ("Hydro-Man") glowing aqua body & shimmering rising water bubbles
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 12;

      ctx.save();
      ctx.shadowBlur = 0;
      for (let e = 0; e < 5; e++) {
        const eu = (t * 2.0 + e * 0.2) % 1;
        const ex = p.x + Math.sin(t * 7 + e * 2.8) * 10 - vx * 0.02 * eu;
        const ey = feetY - eu * 46;
        ctx.strokeStyle = e % 2 === 0 ? `rgba(186, 230, 253, ${1 - eu})` : `rgba(56, 189, 248, ${1 - eu})`;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(ex, ey, 2.2 * (1 - eu * 0.4), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    } else if (el === 'earth') {
      // Clean Granite Rock Man aura & tiny pebble specks when moving
      ctx.shadowColor = '#94a3b8';
      ctx.shadowBlur = 5;
      if (isMoving || isAirborne) {
        ctx.save();
        ctx.shadowBlur = 0;
        for (let e = 0; e < 3; e++) {
          const eu = (t * 2.5 + e * 0.33) % 1;
          const ex = p.x + Math.sin(t * 6 + e * 2.4) * 9;
          const ey = hipY + eu * 20;
          ctx.fillStyle = `rgba(100, 116, 139, ${1 - eu})`;
          ctx.fillRect(ex - 1.3, ey - 1.3, 2.6, 2.6);
        }
        ctx.restore();
      }
    } else if (el === 'air') {
      // Air Man: subtle airy glow (no circles at feet)
      ctx.shadowColor = '#cbd5e1';
      ctx.shadowBlur = 10;
    }

    // Target Team (Enemy) visual indicator: subtle reddish foot-ring & crimson rim glow
    if (isOpponent) {
      ctx.save();
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(239, 68, 68, 0.22)';
      ctx.strokeStyle = 'rgba(220, 38, 38, 0.85)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(p.x, feetY + 1, 16, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.shadowColor = 'rgba(239, 68, 68, 0.9)';
      ctx.shadowBlur = 12;
    }

    // --- BACK-LAYER ELEMENTAL AURAS ---
    if (el === 'air') {
      // Air Man: 3-layered loose billowing Doctor Strange / tattered samurai cape
      ctx.save();
      ctx.shadowBlur = 0;
      const windPull = Math.min(38, 22 + Math.abs(vx) * 0.05);
      const lift = Math.max(-12, Math.min(8, -vy * 0.025));
      const w1 = Math.sin(t * 9.5) * 5;
      const w2 = Math.cos(t * 11.5 + 1.1) * 5.5;
      const w3 = Math.sin(t * 13.5 + 2.3) * 4.5;

      // --- LAYER 1 (Back / Deep Shadow Layer: longest trailing tattered strips) ---
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(shoulderX - dir * 3, shoulderY);
      ctx.quadraticCurveTo(
        shoulderX - dir * (windPull * 0.85),
        shoulderY - 3 + w2 * 0.6 + lift,
        shoulderX - dir * (windPull + 19),
        shoulderY + 5 + w3 + lift
      );
      ctx.lineTo(shoulderX - dir * (windPull + 5), shoulderY + 12 + w2);
      ctx.lineTo(shoulderX - dir * (windPull + 21), shoulderY + 19 + w1 + lift);
      ctx.lineTo(shoulderX - dir * (windPull + 3), shoulderY + 21 + w3 * 0.8);
      ctx.lineTo(shoulderX - dir * (windPull + 15), shoulderY + 28 + w2 + lift);
      ctx.quadraticCurveTo(
        shoulderX - dir * (windPull * 0.4),
        shoulderY + 20 + w1 * 0.4,
        shoulderX - dir * 5,
        shoulderY + 7
      );
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // --- LAYER 2 (Middle Main Tattered Layer with ragged cutout holes) ---
      const midGrad = ctx.createLinearGradient(shoulderX, shoulderY, shoulderX - dir * (windPull + 14), feetY);
      midGrad.addColorStop(0, '#334155');
      midGrad.addColorStop(0.55, '#475569');
      midGrad.addColorStop(1, '#94a3b8');
      ctx.fillStyle = midGrad;
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.2;

      ctx.beginPath();
      ctx.moveTo(shoulderX - dir * 2, shoulderY - 1);
      ctx.quadraticCurveTo(
        shoulderX - dir * (windPull * 0.72),
        shoulderY - 5 + w1 * 0.7 + lift,
        shoulderX - dir * (windPull + 13),
        shoulderY + 1 + w2 + lift
      );
      ctx.lineTo(shoulderX - dir * (windPull + 1), shoulderY + 7 + w1);
      ctx.lineTo(shoulderX - dir * (windPull + 15), shoulderY + 13 + w3 + lift);
      ctx.lineTo(shoulderX - dir * (windPull - 2), shoulderY + 15 + w2 * 0.7);
      ctx.lineTo(shoulderX - dir * (windPull + 10), shoulderY + 22 + w1 + lift);
      ctx.quadraticCurveTo(
        shoulderX - dir * (windPull * 0.34),
        shoulderY + 15 + w2 * 0.4,
        shoulderX - dir * 4,
        shoulderY + 5
      );
      ctx.closePath();

      // Ragged torn holes punched through the middle layer
      const h1x = shoulderX - dir * (windPull * 0.54);
      const h1y = shoulderY + 4.5 + w1 * 0.5 + lift * 0.5;
      ctx.moveTo(h1x - 2.8, h1y);
      ctx.lineTo(h1x, h1y - 2.4);
      ctx.lineTo(h1x + 3.2, h1y - 0.4);
      ctx.lineTo(h1x + 0.8, h1y + 2.5);
      ctx.closePath();

      const h2x = shoulderX - dir * (windPull * 0.78);
      const h2y = shoulderY + 10.5 + w2 * 0.5 + lift * 0.6;
      ctx.moveTo(h2x - 2.5, h2y - 0.5);
      ctx.lineTo(h2x + 0.5, h2y - 2.8);
      ctx.lineTo(h2x + 3, h2y + 0.8);
      ctx.lineTo(h2x - 0.8, h2y + 2.2);
      ctx.closePath();

      ctx.fill('evenodd');
      ctx.stroke();

      // --- LAYER 3 (Top Shoulder Mantle & High Doctor Strange Collar) ---
      const topGrad = ctx.createLinearGradient(shoulderX, shoulderY - 10, shoulderX - dir * (windPull * 0.65), shoulderY + 10);
      topGrad.addColorStop(0, '#475569');
      topGrad.addColorStop(1, '#cbd5e1');
      ctx.fillStyle = topGrad;
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.2;

      ctx.beginPath();
      ctx.moveTo(shoulderX - dir * 1, shoulderY - 2);
      ctx.lineTo(shoulderX - dir * 6, shoulderY - 11);
      ctx.lineTo(shoulderX - dir * 12, shoulderY - 7);
      ctx.quadraticCurveTo(
        shoulderX - dir * (windPull * 0.48),
        shoulderY - 6 + w3 * 0.6 + lift * 0.7,
        shoulderX - dir * (windPull * 0.68),
        shoulderY + 2 + w1 * 0.8 + lift * 0.7
      );
      ctx.lineTo(shoulderX - dir * (windPull * 0.44), shoulderY + 5 + w2 * 0.6);
      ctx.lineTo(shoulderX - dir * (windPull * 0.58), shoulderY + 10 + w3 * 0.7 + lift * 0.5);
      ctx.lineTo(shoulderX - dir * 3, shoulderY + 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Crisp silver-white wind trim along the high collar
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(shoulderX - dir * 1, shoulderY - 2);
      ctx.lineTo(shoulderX - dir * 6, shoulderY - 11);
      ctx.lineTo(shoulderX - dir * 12, shoulderY - 7);
      ctx.stroke();
      ctx.restore();
    } else if (el === 'water') {
      // Water: orbiting liquid ribbon & droplets around torso
      ctx.save();
      ctx.strokeStyle = 'rgba(2, 132, 199, 0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(hipX, hipY - 3, 13, 5, Math.sin(t * 4) * 0.25, t * 5, t * 5 + Math.PI * 1.3);
      ctx.stroke();
      const dropAng = t * 5 + Math.PI * 1.3;
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(hipX + Math.cos(dropAng) * 13, hipY - 3 + Math.sin(dropAng) * 5, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const drawRockSegment = (x1, y1, x2, y2, thickness) => {
      const ang = Math.atan2(y2 - y1, x2 - x1);
      const len = Math.hypot(x2 - x1, y2 - y1);
      if (len < 2) return;
      ctx.save();
      ctx.translate((x1 + x2) / 2, (y1 + y2) / 2);
      ctx.rotate(ang);
      const hw = len * 0.54;
      const hh = thickness * 0.58;

      // 3D granite gradient across the rock block
      const rockGrad = ctx.createLinearGradient(0, -hh, 0, hh);
      rockGrad.addColorStop(0, '#cbd5e1');
      rockGrad.addColorStop(0.5, '#94a3b8');
      rockGrad.addColorStop(1, '#475569');

      ctx.fillStyle = rockGrad;
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-hw, -hh * 0.55);
      ctx.lineTo(-hw * 0.35, -hh);
      ctx.lineTo(hw * 0.45, -hh * 0.9);
      ctx.lineTo(hw, -hh * 0.4);
      ctx.lineTo(hw * 0.92, hh * 0.55);
      ctx.lineTo(hw * 0.3, hh);
      ctx.lineTo(-hw * 0.5, hh * 0.85);
      ctx.lineTo(-hw, hh * 0.4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Sunlit top-left rock bevel highlight
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.75)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-hw * 0.75, -hh * 0.45);
      ctx.lineTo(-hw * 0.3, -hh * 0.78);
      ctx.lineTo(hw * 0.35, -hh * 0.7);
      ctx.stroke();

      // Subtle internal stone fissure crack
      ctx.strokeStyle = 'rgba(30, 41, 59, 0.45)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(-hw * 0.15, -hh * 0.35);
      ctx.lineTo(hw * 0.1, hh * 0.1);
      ctx.lineTo(-hw * 0.05, hh * 0.55);
      ctx.stroke();
      ctx.restore();
    };

    const drawRockJoint = (x, y, r) => {
      ctx.save();
      ctx.fillStyle = '#64748b';
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x - r, y);
      ctx.lineTo(x - r * 0.4, y - r * 0.9);
      ctx.lineTo(x + r * 0.6, y - r * 0.8);
      ctx.lineTo(x + r, y + r * 0.2);
      ctx.lineTo(x + r * 0.3, y + r * 0.9);
      ctx.lineTo(x - r * 0.6, y + r * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };

    const drawLimb = (x1, y1, mx, my, x2, y2) => {
      if (el === 'earth') {
        drawRockSegment(x1, y1, mx, my, 7.2);
        drawRockSegment(mx, my, x2, y2, 6.6);
        if (y2 >= hipY + 10) {
          // Earth: heavy dark basalt rock shoes
          ctx.save();
          ctx.fillStyle = '#1e293b';
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.roundRect(x2 - (dir > 0 ? 3.5 : 6.5), y2 - 3.6, 10, 4.8, 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        } else {
          drawRockJoint(x2, y2, 3.2); // Chunky stone fist
        }
        return;
      }
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(mx, my);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      // Cohesive high-contrast dark shoes at feet for Fire, Water, and Air
      if (y2 >= hipY + 10) {
        const shoePalette = {
          fire: ['#7c2d12', '#431407'],
          water: ['#0c4a6e', '#082f49'],
          air: ['#1e293b', '#0f172a']
        };
        const [shoeFill, shoeStroke] = shoePalette[el] || shoePalette.air;
        ctx.save();
        ctx.fillStyle = shoeFill;
        ctx.strokeStyle = shoeStroke;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(x2 - (dir > 0 ? 3 : 6), y2 - 3.2, 9, 4.4, 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    };

    if (p.attacking) {
      // 3-Stage Flowbound / Alan Becker Martial-Arts Combo Animations
      const step = p.comboStep || 0;
      ctx.beginPath();
      ctx.moveTo(hipX, hipY);
      ctx.lineTo(shoulderX + dir * 3, shoulderY);
      ctx.stroke();

      if (step === 1) {
        // Stage 2: High Roundhouse Kick
        drawLimb(shoulderX + dir * 3, shoulderY, shoulderX - dir * 8, shoulderY + 3, shoulderX - dir * 14, shoulderY - 2);
        drawLimb(shoulderX + dir * 3, shoulderY, shoulderX + dir * 6, shoulderY + 5, shoulderX + dir * 10, shoulderY + 2);
        drawLimb(hipX, hipY, hipX + dir * 12, hipY - 3, hipX + dir * 24, hipY - 9);
        drawLimb(hipX, hipY, hipX - dir * 6, hipY + 9, hipX - dir * 8, feetY);

        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(hipX + dir * 10, hipY - 4, 16, dir > 0 ? -1.1 : Math.PI - 0.5, dir > 0 ? 0.5 : Math.PI + 1.1);
        ctx.stroke();
      } else if (step === 2) {
        // Stage 3: Rising Uppercut / Heavy Finisher
        drawLimb(shoulderX + dir * 3, shoulderY, shoulderX + dir * 11, shoulderY - 8, shoulderX + dir * 18, shoulderY - 19);
        drawLimb(shoulderX + dir * 3, shoulderY, shoulderX - dir * 8, shoulderY + 5, shoulderX - dir * 12, shoulderY + 9);
        drawLimb(hipX, hipY, hipX + dir * 10, hipY + 7, hipX + dir * 16, feetY);
        drawLimb(hipX, hipY, hipX - dir * 9, hipY + 8, hipX - dir * 14, feetY);

        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 3.8;
        ctx.beginPath();
        ctx.arc(shoulderX + dir * 12, shoulderY - 8, 15, dir > 0 ? -1.5 : Math.PI - 0.3, dir > 0 ? 0.3 : Math.PI + 1.5);
        ctx.stroke();
      } else {
        // Stage 1: Crisp Forward Jab
        drawLimb(shoulderX + dir * 3, shoulderY, shoulderX + dir * 13, shoulderY - 1, shoulderX + dir * 24, shoulderY - 2);
        drawLimb(shoulderX + dir * 3, shoulderY, shoulderX - dir * 7, shoulderY + 4, shoulderX - dir * 13, shoulderY + 2);
        drawLimb(hipX, hipY, hipX + dir * 9, hipY + 8, hipX + dir * 15, feetY);
        drawLimb(hipX, hipY, hipX - dir * 8, hipY + 9, hipX - dir * 13, feetY);

        ctx.strokeStyle = '#f9ab00';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(shoulderX + dir * 15, shoulderY - 1, 13, dir > 0 ? -0.9 : Math.PI - 0.9, dir > 0 ? 0.9 : Math.PI + 0.9);
        ctx.stroke();
      }
      ctx.strokeStyle = drawColor;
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

    // Iconic Alan Becker hollow-ring head (or elemental head for Fire / Water / Earth)
    if (el === 'earth') {
      // Darker sculpted basalt/granite stone head with facet highlights & fierce eyes
      ctx.beginPath();
      for (let i = 0; i < 7; i++) {
        const a = (Math.PI * 2 * i) / 7 - Math.PI / 2;
        const r = headR + (i % 2 === 0 ? 1.0 : -0.3);
        const hx = headX + Math.cos(a) * r;
        const hy = headY + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
      }
      ctx.closePath();
      const headGrad = ctx.createRadialGradient(headX - 1.5, headY - 1.5, 1, headX, headY, headR + 1.5);
      headGrad.addColorStop(0, '#94a3b8');
      headGrad.addColorStop(0.5, '#475569');
      headGrad.addColorStop(1, '#1e293b');
      ctx.fillStyle = headGrad;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.6;
      ctx.fill();
      ctx.stroke();

      // Subtle sunlit crown bevel & stone facet line
      ctx.save();
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(headX - 3.5, headY - 4);
      ctx.lineTo(headX, headY - 5.5);
      ctx.lineTo(headX + 3, headY - 4.2);
      ctx.stroke();

      // Fierce glowing eyes facing movement direction
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(headX + dir * 2.2, headY - 0.8, 1.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.arc(headX, headY, headR, 0, Math.PI * 2);
      if (el === 'fire') {
        const headGrad = ctx.createRadialGradient(headX, headY, 1, headX, headY, headR);
        headGrad.addColorStop(0, '#fff7ed');
        headGrad.addColorStop(0.55, '#fb923c');
        headGrad.addColorStop(1, '#ea580c');
        ctx.fillStyle = headGrad;
      } else if (el === 'water') {
        const headGrad = ctx.createRadialGradient(headX, headY, 1, headX, headY, headR);
        headGrad.addColorStop(0, '#f0f9ff');
        headGrad.addColorStop(0.55, '#38bdf8');
        headGrad.addColorStop(1, '#0284c7');
        ctx.fillStyle = headGrad;
      } else if (el === 'air') {
        const headGrad = ctx.createLinearGradient(headX, headY - headR, headX, headY + headR);
        headGrad.addColorStop(0, '#1e293b');
        headGrad.addColorStop(0.55, '#475569');
        headGrad.addColorStop(1, '#cbd5e1');
        ctx.fillStyle = headGrad;
      } else {
        ctx.fillStyle = '#ffffff';
      }
      ctx.fill();
      ctx.stroke();
    }

    // --- FRONT-LAYER ELEMENTAL & FIGHTING STYLE GEAR ---
    if (el === 'fire') {
      // Sleek Human Torch vertical flame wisps rising smoothly off the head (no jagged crown)
      ctx.save();
      ctx.shadowBlur = 0;
      const trail = -Math.max(-8, Math.min(8, vx * 0.025));
      for (let w = -1; w <= 1; w++) {
        const sway = Math.sin(t * 16 + w * 1.8) * 2.5 + trail;
        const h = w === 0 ? 11 : 7;
        ctx.strokeStyle = w === 0 ? 'rgba(253, 224, 71, 0.85)' : 'rgba(234, 88, 12, 0.8)';
        ctx.lineWidth = w === 0 ? 3 : 2.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(headX + w * 3.2, headY - headR + 1);
        ctx.quadraticCurveTo(headX + w * 3.2 + sway * 0.5, headY - headR - h * 0.5, headX + w * 2 + sway, headY - headR - h);
        ctx.stroke();
      }
      ctx.restore();
    } else if (el === 'water') {
      // Sleek Living Water wave wisps flowing smoothly off the head
      ctx.save();
      ctx.shadowBlur = 0;
      const trail = -Math.max(-8, Math.min(8, vx * 0.025));
      for (let w = -1; w <= 1; w++) {
        const sway = Math.sin(t * 12 + w * 1.9) * 3 + trail;
        const h = w === 0 ? 10 : 6.5;
        ctx.strokeStyle = w === 0 ? 'rgba(186, 230, 253, 0.9)' : 'rgba(2, 132, 199, 0.85)';
        ctx.lineWidth = w === 0 ? 2.8 : 2.1;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(headX + w * 3.2, headY - headR + 1);
        ctx.quadraticCurveTo(headX + w * 3.2 + sway * 0.5, headY - headR - h * 0.5, headX + w * 2 + sway, headY - headR - h);
        ctx.stroke();
      }
      ctx.restore();
    } else if (el === 'earth') {
      // Sculpted 3D rock torso & shoulder boulders
      ctx.save();
      ctx.shadowBlur = 0;
      drawRockSegment(hipX, hipY, shoulderX, shoulderY, 12.0);
      drawRockJoint(shoulderX - 5.5, shoulderY, 3.8);
      drawRockJoint(shoulderX + 5.5, shoulderY, 3.8);
      ctx.restore();
    } else if (el === 'air') {
      // Sleek swirling wind-stream wisps flowing smoothly off the top of the head
      ctx.save();
      ctx.shadowBlur = 0;
      const trail = -Math.max(-9, Math.min(9, vx * 0.03)) - dir * 2;
      for (let w = -1; w <= 1; w++) {
        const sway = Math.sin(t * 15 + w * 1.7) * 3.5 + trail;
        const h = w === 0 ? 11 : 7;
        ctx.strokeStyle = w === 0 ? 'rgba(241, 245, 249, 0.95)' : 'rgba(148, 163, 184, 0.85)';
        ctx.lineWidth = w === 0 ? 2.6 : 1.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(headX + w * 3.2, headY - headR + 1);
        ctx.quadraticCurveTo(headX + w * 3 + sway * 0.6, headY - headR - h * 0.5, headX + w * 2 + sway * 1.2, headY - headR - h);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (style === 'striker' && el !== 'fire' && el !== 'water' && el !== 'earth' && el !== 'air') {
      // Striker: martial-arts headband with fluttering tails (skipped on Human Torch fire head)
      ctx.save();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(headX - headR, headY - 1);
      ctx.lineTo(headX + headR, headY - 1);
      ctx.stroke();
      const tailWave = Math.sin(t * 14) * 2.5;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(headX - dir * headR, headY - 1);
      ctx.lineTo(headX - dir * (headR + 8), headY - 3 + tailWave);
      ctx.moveTo(headX - dir * headR, headY - 1);
      ctx.lineTo(headX - dir * (headR + 7), headY + 2 - tailWave);
      ctx.stroke();
      ctx.restore();
    } else if (style === 'sentinel') {
      // Sentinel: glowing energy shield arc on lead side
      ctx.save();
      ctx.strokeStyle = '#6366f1';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(shoulderX + dir * 9, shoulderY + 5, 9, dir > 0 ? -0.85 : Math.PI - 0.85, dir > 0 ? 0.85 : Math.PI + 0.85);
      ctx.stroke();
      ctx.restore();
    } else if (style === 'acrobat' && (isAirborne || isMoving)) {
      // Acrobat: sleek speed chevrons trailing behind
      ctx.save();
      ctx.strokeStyle = 'rgba(99, 102, 241, 0.7)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(hipX - dir * 10, hipY - 4);
      ctx.lineTo(hipX - dir * 15, hipY);
      ctx.lineTo(hipX - dir * 10, hipY + 4);
      ctx.stroke();
      ctx.restore();
    }

    // Elemental hand-cast aura & charging orb (replaces crossbow)
    if (!isClimbing && !p.web && !p.attacking) {
      const pull = p.bowPull || 0;
      const release = p.bowRelease || 0;
      const el = p.element || state.myElement || 'fire';
      const aimAngle = !isOpponent
        ? Math.atan2(state.mouse.y - shoulderY, state.mouse.x - shoulderX)
        : (dir > 0 ? 0 : Math.PI);

      const handX = shoulderX + Math.cos(aimAngle) * (13 - release * 3);
      const handY = shoulderY + Math.sin(aimAngle) * (13 - release * 3);

      // Outstretched casting arm when charging or firing
      if (pull > 0.05 || release > 0.05) {
        ctx.strokeStyle = drawColor;
        ctx.lineWidth = 3.6;
        ctx.beginPath();
        ctx.moveTo(shoulderX, shoulderY);
        ctx.lineTo(handX, handY);
        ctx.stroke();

        const orbR = 3.5 + pull * 4.5 + release * 2;
        const orbColors = {
          fire: ['#ea580c', '#fde047'],
          water: ['#0284c7', '#bae6fd'],
          earth: ['#78716c', '#d6d3d1'],
          air: ['#0d9488', '#99f6e4']
        };
        const [outer, inner] = orbColors[el] || orbColors.fire;
        ctx.save();
        ctx.fillStyle = outer;
        ctx.beginPath();
        ctx.arc(handX, handY, orbR, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = inner;
        ctx.beginPath();
        ctx.arc(handX, handY, orbR * 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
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

    // Subtle player label above head (reddish crimson for enemy target team)
    ctx.fillStyle = isOpponent ? '#dc2626' : '#334155';
    ctx.font = 'bold 10px Consolas, "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tag, headX, isOpponent ? headY - 23 : headY - 12);

    ctx.restore();
  }

  function render() {
    if ((window.devicePixelRatio || 1) !== currentDpr) {
      resizeCanvas();
    }
    const { hoveredCell, players, myId, me, webProjectiles, hitEffects } = state;

    // Clear full backing buffer (including any letterbox margins)
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Apply uniform aspect-ratio-preserving transform
    ctx.setTransform(
      viewScale * currentDpr,
      0,
      0,
      viewScale * currentDpr,
      offsetX * currentDpr,
      offsetY * currentDpr
    );

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, WORLD_W, WORLD_H);
    ctx.clip();
    if (state.screenShake > 0.1 && !state.bossMode) {
      const sx = (Math.random() - 0.5) * state.screenShake;
      const sy = (Math.random() - 0.5) * state.screenShake;
      ctx.translate(sx, sy);
    }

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
      ctx.restore();
      return;
    }

    // 7. Earth Mountain-Style Rocks (~3cm / 120px diameter, erupting up & crumbling down on expiry)
    const nowWallMs = Date.now();
    const nowSec = performance.now() / 1000;
    for (const w of state.rockWalls) {
      const timeLeft = Math.max(0, w.expiresAt - nowWallMs);
      const rise = w.spawnedAt ? Math.min(1, (nowWallMs - w.spawnedAt) / 280) : 1;
      // During final 0.65s: shake, split outward, and crumble down into the ground before vanishing
      const crumblePhase = timeLeft < 650 ? 1 - timeLeft / 650 : 0; // 0 -> 1
      const heightFactor = rise * (1 - crumblePhase * crumblePhase);
      const curH = w.h * heightFactor;
      const baseY = w.y + w.h;
      const topY = baseY - curH;
      const shakeX = crumblePhase > 0 ? Math.sin(nowSec * 60) * 3 * (1 - crumblePhase) : 0;
      const splitOut = crumblePhase * 12;

      ctx.save();
      ctx.globalAlpha = crumblePhase > 0.7 ? Math.max(0, (1 - crumblePhase) / 0.3) : 1;
      ctx.translate(shakeX, 0);

      // Cluster of small jagged mountain-style rock pieces interlocking & rising from the ground
      const drawRockPiece = (pts, topColor, botColor, offsetX = 0) => {
        const minY = Math.min(...pts.map(pt => pt[1]));
        const grad = ctx.createLinearGradient(w.x, minY, w.x, baseY);
        grad.addColorStop(0, topColor);
        grad.addColorStop(1, botColor);
        ctx.fillStyle = grad;
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        pts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px + offsetX, py) : ctx.lineTo(px + offsetX, py)));
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Sunlit left facet edge
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(pts[0][0] + offsetX + 1, pts[0][1] - 1);
        ctx.lineTo(pts[1][0] + offsetX + 1, pts[1][1] + 1);
        ctx.stroke();
      };

      // 1. Back-left jagged peak piece
      drawRockPiece([
        [w.x + w.w * 0.04, baseY],
        [w.x + w.w * 0.2, topY + curH * 0.24],
        [w.x + w.w * 0.36, topY + curH * 0.38],
        [w.x + w.w * 0.42, baseY]
      ], '#94a3b8', '#475569', -splitOut * 0.7);

      // 2. Back-right jagged peak piece
      drawRockPiece([
        [w.x + w.w * 0.54, baseY],
        [w.x + w.w * 0.68, topY + curH * 0.2],
        [w.x + w.w * 0.86, topY + curH * 0.36],
        [w.x + w.w * 0.96, baseY]
      ], '#64748b', '#334155', splitOut * 0.7);

      // 3. Tall center mountain spire piece
      drawRockPiece([
        [w.x + w.w * 0.26, baseY],
        [w.x + w.w * 0.44, topY + curH * 0.04],
        [w.x + w.w * 0.56, topY],
        [w.x + w.w * 0.7, topY + curH * 0.32],
        [w.x + w.w * 0.74, baseY]
      ], '#cbd5e1', '#475569', 0);

      // 4. Front-left small rock piece
      drawRockPiece([
        [w.x, baseY],
        [w.x + w.w * 0.1, topY + curH * 0.56],
        [w.x + w.w * 0.25, topY + curH * 0.5],
        [w.x + w.w * 0.34, baseY]
      ], '#cbd5e1', '#64748b', -splitOut);

      // 5. Front-center small wedged rock piece
      drawRockPiece([
        [w.x + w.w * 0.31, baseY],
        [w.x + w.w * 0.46, topY + curH * 0.52],
        [w.x + w.w * 0.62, topY + curH * 0.58],
        [w.x + w.w * 0.68, baseY]
      ], '#94a3b8', '#334155', 0);

      // 6. Front-right small rock piece
      drawRockPiece([
        [w.x + w.w * 0.66, baseY],
        [w.x + w.w * 0.8, topY + curH * 0.52],
        [w.x + w.w * 0.94, topY + curH * 0.64],
        [w.x + w.w, baseY]
      ], '#94a3b8', '#475569', splitOut);

      // Ground crack line at base
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(w.x - 4 - splitOut, baseY);
      ctx.lineTo(w.x + w.w + 4 + splitOut, baseY);
      ctx.stroke();
      ctx.restore();
    }

    // 7a2. Air Q Cyclones (~3cm / 120px diameter realistic swirling tornado funnel)
    for (const cyc of state.cyclones) {
      ctx.save();
      ctx.translate(cyc.x, cyc.y);

      const funnelH = cyc.r * 1.9;
      const layers = 9;

      // Ground dust cloud at base of tornado
      ctx.fillStyle = 'rgba(100, 116, 139, 0.25)';
      ctx.beginPath();
      ctx.ellipse(0, funnelH * 0.48, cyc.r * 0.55, cyc.r * 0.16, 0, 0, Math.PI * 2);
      ctx.fill();

      // Tapered swaying tornado vortex (wide storm top -> tight spinning base)
      for (let i = 0; i < layers; i++) {
        const u = i / (layers - 1); // 0 = bottom, 1 = top
        const yOff = funnelH * (0.45 - u * 0.9);
        const sway = Math.sin(nowSec * 14 + u * 5.2) * (6 + u * 8);
        const rx = cyc.r * (0.18 + u * 0.78);
        const ry = Math.max(4, rx * 0.28);

        // Translucent misty vortex body
        ctx.fillStyle = `rgba(148, 163, 184, ${0.14 + (1 - u) * 0.12})`;
        ctx.beginPath();
        ctx.ellipse(sway, yOff, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();

        // Swirling wind ribbon bands wrapping around the funnel
        const phase = nowSec * 18 + i * 1.3;
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(241, 245, 249, 0.85)' : 'rgba(71, 85, 105, 0.65)';
        ctx.lineWidth = 1.6 + u * 1.2;
        ctx.beginPath();
        ctx.ellipse(sway, yOff, rx, ry, 0, phase % (Math.PI * 2), (phase % (Math.PI * 2)) + Math.PI * 1.15);
        ctx.stroke();
      }

      // Orbiting wind-blown debris specks spiraling up the vortex
      for (let d = 0; d < 8; d++) {
        const du = ((nowSec * 1.4 + d * 0.125) % 1);
        const dy = funnelH * (0.45 - du * 0.9);
        const dr = cyc.r * (0.24 + du * 0.72);
        const da = nowSec * 16 + d * 2.1;
        const dx = Math.cos(da) * dr;
        ctx.fillStyle = d % 2 === 0 ? '#475569' : '#cbd5e1';
        ctx.fillRect(dx - 1.5, dy - 1.5, 3, 2);
      }

      ctx.restore();
    }

    // 7a3. Fire Q Sky-Drop Lava Balls in flight (blazing meteor streak from the sky)
    for (const b of state.lavaBalls) {
      ctx.save();
      // Blazing vertical sky-trail above the falling lava ball
      const grad = ctx.createLinearGradient(b.x, b.y - 54, b.x, b.y);
      grad.addColorStop(0, 'rgba(234, 88, 12, 0)');
      grad.addColorStop(0.5, 'rgba(234, 88, 12, 0.55)');
      grad.addColorStop(1, 'rgba(253, 224, 71, 0.9)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(b.x, b.y - 54);
      ctx.lineTo(b.x - 10, b.y);
      ctx.lineTo(b.x + 10, b.y);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(b.x, b.y, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.arc(b.x, b.y, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(b.x, b.y + 1, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 7a4. Fire Q Molotov Lava Pools (~1cm / 44px diameter)
    for (const pool of state.lavaPools) {
      const rem = Math.max(0, (pool.expiresAt - nowWallMs) / 3500);
      ctx.save();
      ctx.globalAlpha = Math.min(1, 0.35 + rem * 0.65);
      // Glowing molten pool
      ctx.fillStyle = 'rgba(220, 38, 38, 0.72)';
      ctx.beginPath();
      ctx.ellipse(pool.x, pool.y, pool.r, pool.r * 0.48, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(251, 146, 60, 0.85)';
      ctx.beginPath();
      ctx.ellipse(pool.x, pool.y, pool.r * 0.7, pool.r * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();
      // Flickering flame tongues
      for (let f = -1; f <= 1; f++) {
        const fh = 8 + Math.sin(nowSec * 18 + f * 2.1) * 4;
        ctx.fillStyle = f === 0 ? '#fde047' : '#f97316';
        ctx.beginPath();
        ctx.moveTo(pool.x + f * 9 - 4, pool.y);
        ctx.quadraticCurveTo(pool.x + f * 9, pool.y - fh - 5, pool.x + f * 9 + 4, pool.y);
        ctx.fill();
      }
      ctx.restore();
    }

    // 7a5. Water Q Rain Pouring from Top & Slippery Water Puddles (10s)
    for (const rz of state.rainZones) {
      const rem = Math.max(0, (rz.expiresAt - nowWallMs) / 10000);
      ctx.save();
      ctx.globalAlpha = Math.min(1, 0.35 + rem * 0.65);

      // Shimmering water puddle on the ground
      ctx.fillStyle = 'rgba(2, 132, 199, 0.45)';
      ctx.beginPath();
      ctx.ellipse(rz.x, rz.y, rz.r, rz.r * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.85)';
      ctx.lineWidth = 1.6;
      const rip = ((nowSec * 1.8) % 1);
      ctx.beginPath();
      ctx.ellipse(rz.x, rz.y, rz.r * (0.3 + rip * 0.65), rz.r * 0.25 * (0.3 + rip * 0.65), 0, 0, Math.PI * 2);
      ctx.stroke();

      // Pouring rain streaks falling all the way from the top of the sheet down to the puddle
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.78)';
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      const rainSpan = Math.max(40, rz.y - HEADER_H);
      for (let r = 0; r < 18; r++) {
        const rx = rz.x - rz.r * 0.85 + (r / 17) * (rz.r * 1.7);
        const dropProgress = (nowSec * 3.2 + r * 0.17) % 1;
        const ry = HEADER_H + dropProgress * rainSpan;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 2, Math.min(rz.y, ry + 14));
        ctx.stroke();
      }

      ctx.restore();
    }

    // 7a6. Active Map Blocks (Sheet2 Merged Cells & Sheet3 Pivot Table)
    const activeMap = MAPS[state.mapId] || MAPS.sheet1;
    if (activeMap.blocks && activeMap.blocks.length > 0) {
      for (const b of activeMap.blocks) {
        ctx.save();
        if (b.bounce) {
          ctx.fillStyle = 'rgba(16, 185, 129, 0.22)';
          ctx.fillRect(b.x, b.y, b.w, b.h);
          ctx.strokeStyle = '#059669';
          ctx.lineWidth = 2;
          ctx.strokeRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2);
          ctx.fillStyle = '#065f46';
          ctx.font = 'bold 10px Consolas, monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(b.label || '▲ PIVOT', b.x + b.w / 2, b.y + b.h / 2);
        } else {
          ctx.fillStyle = '#e2e8f0';
          ctx.fillRect(b.x, b.y, b.w, b.h);
          ctx.strokeStyle = '#475569';
          ctx.lineWidth = 2;
          ctx.strokeRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2);
          ctx.fillStyle = '#334155';
          ctx.font = 'bold 10px Consolas, monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(b.label || 'MERGED', b.x + b.w / 2, b.y + b.h / 2);
        }
        ctx.restore();
      }
    }

    // 7a7. Sudden Death #N/A Danger Zones
    if (state.suddenDeathLevel > 0) {
      const sd = state.suddenDeathLevel;
      const pulse = 0.18 + Math.sin(nowSec * 5) * 0.06;
      ctx.save();
      ctx.fillStyle = `rgba(220, 38, 38, ${pulse})`;
      // Left & right deleted columns
      const sideW = sd * CELL_W;
      ctx.fillRect(HEADER_W, HEADER_H, sideW, WORLD_H - HEADER_H);
      ctx.fillRect(WORLD_W - sideW, HEADER_H, sideW, WORLD_H - HEADER_H);
      // Rising bottom rows
      const botH = sd * CELL_H;
      ctx.fillRect(HEADER_W + sideW, WORLD_H - botH, WORLD_W - HEADER_W - sideW * 2, botH);

      ctx.fillStyle = 'rgba(185, 28, 28, 0.72)';
      ctx.font = 'bold 10px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let c = 0; c < sd; c++) {
        for (let r = 1; r < ROWS; r += 3) {
          ctx.fillText('#N/A', HEADER_W + c * CELL_W + CELL_W / 2, HEADER_H + r * CELL_H + CELL_H / 2);
          ctx.fillText('#N/A', HEADER_W + (COLS - 1 - c) * CELL_W + CELL_W / 2, HEADER_H + r * CELL_H + CELL_H / 2);
        }
      }
      for (let r = ROWS - sd; r < ROWS; r++) {
        for (let c = sd; c < COLS - sd; c += 2) {
          ctx.fillText('#N/A', HEADER_W + c * CELL_W + CELL_W / 2, HEADER_H + r * CELL_H + CELL_H / 2);
        }
      }
      ctx.restore();
    }

    // 7a8. Interactive Cell Hazards & Power-Ups
    for (const cp of state.cellPickups) {
      const cx = HEADER_W + cp.c * CELL_W;
      const cy = HEADER_H + cp.r * CELL_H;
      const pulse = 0.75 + Math.sin(nowSec * 6) * 0.25;
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.fillStyle = cp.type === 'hazard' ? 'rgba(220, 38, 38, 0.22)' :
                      cp.type === 'heal' ? 'rgba(22, 163, 74, 0.22)' :
                      cp.type === 'speed' ? 'rgba(37, 99, 235, 0.22)' : 'rgba(8, 145, 178, 0.22)';
      ctx.fillRect(cx + 1, cy + 1, CELL_W - 2, CELL_H - 2);
      ctx.strokeStyle = cp.color || '#16a34a';
      ctx.lineWidth = 2;
      ctx.strokeRect(cx + 1, cy + 1, CELL_W - 2, CELL_H - 2);
      ctx.fillStyle = cp.color || '#16a34a';
      ctx.font = 'bold 9.5px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(cp.label, cx + CELL_W / 2, cy + CELL_H / 2);
      ctx.restore();
    }

    // 7a9. Elemental Combos (Steam Cloud, Fire Tornado, Mud Trap)
    for (const cb of state.combos) {
      const rem = Math.max(0, (cb.expiresAt - nowWallMs) / 6000);
      ctx.save();
      ctx.globalAlpha = Math.min(1, 0.35 + rem * 0.65);
      if (cb.type === 'steam') {
        ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
        for (let k = 0; k < 5; k++) {
          const ox = Math.cos(nowSec * 1.5 + k * 1.3) * (cb.r * 0.35);
          const oy = Math.sin(nowSec * 1.2 + k * 1.7) * (cb.r * 0.25);
          ctx.beginPath();
          ctx.arc(cb.x + ox, cb.y + oy, cb.r * 0.48, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (cb.type === 'fire_tornado') {
        for (let k = 0; k < 6; k++) {
          const yOff = -40 + k * 14;
          const w = 18 + (5 - k) * 9;
          ctx.strokeStyle = k % 2 === 0 ? '#f97316' : '#facc15';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.ellipse(cb.x + Math.sin(nowSec * 12 + k) * 6, cb.y + yOff, w, 7, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (cb.type === 'mud') {
        ctx.fillStyle = 'rgba(120, 53, 15, 0.58)';
        ctx.beginPath();
        ctx.ellipse(cb.x, cb.y, cb.r, cb.r * 0.3, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(180, 83, 9, 0.8)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.restore();
    }

    // 7b. Elemental skill expanding VFX (Flame Burst, Tidal Surge, Wind Dash)
    for (const fx of state.elementalFx) {
      const progress = 1 - fx.life / (fx.maxLife || 0.45);
      const radius = fx.type === 'fire_burst' ? 20 + progress * 100 : 14 + progress * 55;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - progress);
      ctx.strokeStyle = fx.color || '#ea580c';
      ctx.lineWidth = fx.type === 'fire_burst' ? 5 : 3;
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 7c. Elemental projectiles in flight (Fireball, Water Stream, Boulder, Wind Blade)
    for (const p of webProjectiles) {
      const ang = Math.atan2(p.vy, p.vx);
      const el = p.element || 'fire';

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(ang);

      if (el === 'fire') {
        // Clash of Clans Wizard-style Blazing Fireball (glowing aura, flame tongues, hot core)
        ctx.fillStyle = 'rgba(234, 88, 12, 0.35)';
        ctx.beginPath();
        ctx.ellipse(-4, 0, 16, 9, 0, 0, Math.PI * 2);
        ctx.fill();

        // Trailing flame tongues
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.moveTo(8, 0);
        ctx.lineTo(-4, -7);
        ctx.lineTo(-15, -3);
        ctx.lineTo(-9, 0);
        ctx.lineTo(-15, 3);
        ctx.lineTo(-4, 7);
        ctx.closePath();
        ctx.fill();

        // Blazing orange mid-core
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.arc(2, 0, 6.5, 0, Math.PI * 2);
        ctx.fill();

        // Bright white-yellow wizard fireball center
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(3.5, 0, 3.6, 0, Math.PI * 2);
        ctx.fill();
      } else if (el === 'water') {
        // Flowing Water Stream
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 4.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-14, 0);
        ctx.quadraticCurveTo(-4, -5, 10, 0);
        ctx.stroke();
        ctx.fillStyle = '#bae6fd';
        ctx.beginPath();
        ctx.arc(9, 0, 3.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (el === 'earth') {
        // Heavy Boulder
        ctx.fillStyle = '#78716c';
        ctx.strokeStyle = '#44403c';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(8, 0);
        ctx.lineTo(4, -7);
        ctx.lineTo(-6, -6);
        ctx.lineTo(-9, 2);
        ctx.lineTo(-3, 7);
        ctx.lineTo(6, 5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        // Realistic Mini-Cyclone wind funnel oriented toward target
        const spin = Math.sin(nowSec * 28) * 2.5;
        ctx.fillStyle = 'rgba(148, 163, 184, 0.28)';
        ctx.beginPath();
        ctx.moveTo(9, -8);
        ctx.lineTo(-12, -2);
        ctx.lineTo(-12, 2);
        ctx.lineTo(9, 8);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.ellipse(7, 0, 2.8, 8.5, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(0, spin * 0.5, 2.2, 5.8, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#94a3b8';
        ctx.beginPath();
        ctx.ellipse(-7, -spin * 0.5, 1.8, 3.2, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.restore();
    }

    // 7d. Elemental particles & motion trails
    for (const pt of state.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / (pt.maxLife || 0.25));
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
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

    // 10. Spectator pill when eliminated while teammates are still fighting live
    if (state.joined && state.phase === 'playing' && !state.roundOver && me.hp <= 0) {
      ctx.save();
      const label = '👁 KO — SPECTATING LIVE MATCH';
      ctx.font = 'bold 12px "Segoe UI", Arial, sans-serif';
      const tw = ctx.measureText(label).width + 24;
      const bx = WORLD_W / 2 - tw / 2;
      const by = HEADER_H + 10;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
      ctx.beginPath();
      ctx.roundRect(bx, by, tw, 26, 13);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, WORLD_W / 2, by + 13);
      ctx.restore();
    }
    ctx.restore();
  }

  return { resizeCanvas, screenToWorld, render };
}
