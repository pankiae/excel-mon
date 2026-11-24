import { state } from './state.js';

const p1HpEl = document.getElementById('p1-hp');
const p2HpEl = document.getElementById('p2-hp');
const p1ScoreEl = document.getElementById('p1-score');
const p2ScoreEl = document.getElementById('p2-score');
const roundLabelEl = document.getElementById('round-label');
const formulaEl = document.getElementById('formula-text');
const cellCoordEl = document.getElementById('cell-coord');
const statusEl = document.getElementById('status-text');
const roomLabelEl = document.getElementById('room-label');
const bannerEl = document.getElementById('banner');

export function updateHud() {
  const p1 = Object.values(state.players).find(p => p.slot === 1);
  const p2 = Object.values(state.players).find(p => p.slot === 2);
  const hp1 = p1 ? (p1.id === state.myId ? state.me.hp : p1.hp) : 100;
  const hp2 = p2 ? (p2.id === state.myId ? state.me.hp : p2.hp) : 100;
  p1HpEl.style.width = `${Math.max(0, Math.min(100, hp1))}%`;
  p2HpEl.style.width = `${Math.max(0, Math.min(100, hp2))}%`;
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
