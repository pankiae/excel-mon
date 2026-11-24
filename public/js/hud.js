import { state } from './state.js';

const myHudEl = document.getElementById('my-hud');
const myDotEl = document.getElementById('my-dot');
const myNameEl = document.getElementById('my-name');
const myHpEl = document.getElementById('my-hp');
const myHpTextEl = document.getElementById('my-hp-text');
const p1ScoreEl = document.getElementById('p1-score');
const p2ScoreEl = document.getElementById('p2-score');
const roundLabelEl = document.getElementById('round-label');
const formulaEl = document.getElementById('formula-text');
const cellCoordEl = document.getElementById('cell-coord');
const statusEl = document.getElementById('status-text');
const roomLabelEl = document.getElementById('room-label');
const bannerEl = document.getElementById('banner');
const headerCenterEl = document.querySelector('.header-center');
const controlsHintEl = document.querySelector('.tb-controls-hint');
const docTitleEl = document.querySelector('.doc-title');

let savedFormula = '=READY()';

export function setBossModeUI(active) {
  if (headerCenterEl) headerCenterEl.style.visibility = active ? 'hidden' : 'visible';
  if (controlsHintEl) controlsHintEl.style.visibility = active ? 'hidden' : 'visible';
  if (docTitleEl) {
    docTitleEl.textContent = active ? 'AI_Study_Plan_2026.xlsx' : 'Q4_Financial_Model.xlsx';
  }
  if (active) {
    savedFormula = formulaEl.textContent;
    formulaEl.textContent = '=SUM(K5:K16)';
    bannerEl.classList.add('hidden');
  } else {
    formulaEl.textContent = savedFormula;
  }
}

export function updateHud() {
  const isP1 = state.mySlot === 1;
  myHudEl.classList.toggle('p1', isP1);
  myHudEl.classList.toggle('p2', !isP1);
  myDotEl.classList.toggle('p1-dot', isP1);
  myDotEl.classList.toggle('p2-dot', !isP1);
  myNameEl.textContent = `You (P${state.mySlot})`;

  const hp = Math.max(0, Math.min(100, Math.round(state.me.hp)));
  myHpEl.style.width = `${hp}%`;
  myHpTextEl.textContent = `${hp} HP`;
}

export function setScores(scores) {
  p1ScoreEl.textContent = scores?.[1] || 0;
  p2ScoreEl.textContent = scores?.[2] || 0;
}

export function setRound(round) {
  roundLabelEl.textContent = `R${round || 1}`;
}

export function setFormula(text) {
  formulaEl.textContent = text;
}

export function setCellCoord(text) {
  cellCoordEl.textContent = text;
}

export function setStatus(text) {
  statusEl.textContent = text;
}

export function setRoomLabel(text) {
  roomLabelEl.textContent = text;
}

export function showBanner(text) {
  bannerEl.textContent = text;
  bannerEl.classList.remove('hidden');
}

export function hideBanner() {
  bannerEl.classList.add('hidden');
}
