import { state } from './state.js';

const myHudEl = document.getElementById('my-hud');
const myDotEl = document.getElementById('my-dot');
const myNameEl = document.getElementById('my-name');
const myHpEl = document.getElementById('my-hp');
const myHpTrailEl = document.getElementById('my-hp-trail');
const myHpTextEl = document.getElementById('my-hp-text');
const myStyleBadgeEl = document.getElementById('my-style-badge');
const qSkillPillEl = document.getElementById('q-skill-pill');
const qSkillLabelEl = document.getElementById('q-skill-label');
const myPowerEl = document.getElementById('my-power');
const myPowerTextEl = document.getElementById('my-power-text');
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
  const isTeamA = state.myTeam === 'A';
  myHudEl.classList.toggle('p1', isTeamA);
  myHudEl.classList.toggle('p2', !isTeamA);
  myDotEl.classList.toggle('p1-dot', isTeamA);
  myDotEl.classList.toggle('p2-dot', !isTeamA);
  const elIcons = { fire: '🔥', water: '💧', earth: '🪨', air: '💨' };
  const styleLabels = {
    striker: '🥋 Striker',
    acrobat: '⚡ Acrobat',
    sentinel: '🛡️ Sentinel',
    bender: '🎯 Bender'
  };
  const elIcon = elIcons[state.myElement] || '🔥';
  myNameEl.textContent = state.myName ? `${elIcon} ${state.myName} (Team ${state.myTeam})` : 'You';
  if (myStyleBadgeEl) myStyleBadgeEl.textContent = styleLabels[state.myStyle] || '🥋 Striker';

  const hp = Math.max(0, Math.min(100, Math.round(state.me.hp)));
  myHpEl.style.width = `${hp}%`;
  if (myHpTrailEl) myHpTrailEl.style.width = `${hp}%`;
  myHpTextEl.textContent = hp > 0 ? `${hp} HP` : 'KO';

  if (qSkillPillEl && qSkillLabelEl) {
    const cd = state.me.skillCooldown || 0;
    const isReady = cd <= 0.05;
    qSkillPillEl.classList.toggle('ready', isReady);
    qSkillLabelEl.textContent = isReady ? `${elIcon} READY` : `${elIcon} ${cd.toFixed(1)}s`;
  }

  const power = Math.max(0, Math.min(40, Math.round(state.me.power || 0)));
  if (myPowerEl) myPowerEl.style.width = `${(power / 40) * 100}%`;
  if (myPowerTextEl) myPowerTextEl.textContent = `${power}/40`;
}

export function setScores(scores) {
  p1ScoreEl.textContent = scores?.A || 0;
  p2ScoreEl.textContent = scores?.B || 0;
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
