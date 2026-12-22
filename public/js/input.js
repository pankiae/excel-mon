import { COLS, ROWS, HEADER_W, HEADER_H, CELL_W, CELL_H, WORLD_W, WORLD_H } from './config.js';
import { state } from './state.js';
import { setCellCoord, setBossModeUI } from './hud.js';
import { tryJump, tryDash, tryAttachWeb, tryMelee, tryWebShot, tryElementalSkill } from './physics.js';

export function bindInput(canvas, net, renderer) {
  function screenToWorld(clientX, clientY) {
    if (renderer && typeof renderer.screenToWorld === 'function') {
      return renderer.screenToWorld(clientX, clientY);
    }
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * WORLD_W,
      y: ((clientY - rect.top) / rect.height) * WORLD_H
    };
  }

  function clearInputs() {
    for (const k of Object.keys(state.keys)) {
      state.keys[k] = false;
    }
    state.mouse.leftDown = false;
    state.me.bowPull = 0;
    state.me.web = null;
  }

  window.addEventListener('blur', clearInputs);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearInputs();
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!state.bossMode) {
        clearInputs();
        state.bossMode = true;
        setBossModeUI(true);
      }
      return;
    }
    if (state.bossMode || !state.joined || state.phase !== 'playing') return;

    const k = e.key.toLowerCase();
    state.keys[k] = true;
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
      e.preventDefault();
    }
    if (k === ' ' && !state.roundOver) {
      tryJump();
    }
    if (k === 'f' && !state.roundOver) {
      tryMelee(net.emitMeleeHit);
    }
    if (k === 'e' && !state.roundOver) {
      tryWebShot(net.emitFireWebShot);
    }
    if (k === 'q' && !state.roundOver) {
      tryElementalSkill(net.emitElementalSkill);
    }
    if (k === 'shift' && !state.roundOver) {
      tryDash();
    }
  });

  window.addEventListener('keyup', (e) => {
    state.keys[e.key.toLowerCase()] = false;
  });

  canvas.addEventListener('mousemove', (e) => {
    const pos = screenToWorld(e.clientX, e.clientY);
    state.mouse.x = pos.x;
    state.mouse.y = pos.y;

    const c = Math.floor((pos.x - HEADER_W) / CELL_W);
    const r = Math.floor((pos.y - HEADER_H) / CELL_H);
    if (c >= 0 && c < COLS && r >= 0 && r < ROWS) {
      state.hoveredCell = { c, r };
      setCellCoord(`${String.fromCharCode(65 + c)}${r + 1}`);
    }
  });

  canvas.addEventListener('mousedown', (e) => {
    if (state.roundOver || state.bossMode || !state.joined || state.phase !== 'playing') return;
    const pos = screenToWorld(e.clientX, e.clientY);
    state.mouse.x = pos.x;
    state.mouse.y = pos.y;

    if (e.button === 0) {
      // Left-Click hold: pull back crossbow string
      state.mouse.leftDown = true;
    } else if (e.button === 2) {
      // Right-Click: Shoot web tether / web-zip
      tryAttachWeb(pos.x, pos.y);
    }
  });

  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) {
      if (state.mouse.leftDown && state.joined && state.phase === 'playing' && !state.bossMode && !state.roundOver) {
        // Release Left-Click: fire crossbow bolt with snap release!
        tryWebShot(net.emitFireWebShot);
      }
      state.mouse.leftDown = false;
      state.me.bowPull = 0;
    } else if (e.button === 2) {
      state.me.web = null;
    }
  });

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  // Secret resume button: clicking "Extensions" in the menu bar resumes the game
  const extensionsBtn = document.getElementById('extensions-btn');
  if (extensionsBtn) {
    extensionsBtn.addEventListener('click', () => {
      if (state.bossMode) {
        state.bossMode = false;
        setBossModeUI(false);
      }
    });
  }
}
