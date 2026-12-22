import { createRenderer } from './renderer.js';
import { createNetwork } from './network.js';
import { bindInput } from './input.js';
import { updatePhysics } from './physics.js';
import { state } from './state.js';

const canvas = document.getElementById('game-canvas');
const viewport = document.getElementById('sheet-viewport');

const renderer = createRenderer(canvas, viewport);
const net = createNetwork();

// Wire SFX Mute/Unmute toggle button in bottom status bar
const btnSfxToggle = document.getElementById('btn-sfx-toggle');
if (btnSfxToggle) {
  btnSfxToggle.addEventListener('click', () => {
    state.sfxMuted = !state.sfxMuted;
    btnSfxToggle.textContent = state.sfxMuted ? '🔇 SFX Off' : '🔊 SFX On';
  });
}

// Wire bottom Excel sheet tabs for map selection (only allowed in lobby before match starts)
document.querySelectorAll('.sheet-tab[data-map]').forEach((tab) => {
  tab.addEventListener('click', () => {
    if (state.phase !== 'lobby') return;
    const mapId = tab.dataset.map;
    if (mapId) net.emitSelectMap(mapId);
  });
});

// Wire Lobby Rounds Picker (3 Rounds default / 5 Rounds)
document.querySelectorAll('#rounds-picker [data-rounds]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const rounds = Number(btn.dataset.rounds);
    if (rounds === 3 || rounds === 5) {
      document.querySelectorAll('#rounds-picker [data-rounds]').forEach((b) => {
        b.classList.toggle('active', Number(b.dataset.rounds) === rounds);
      });
      net.emitSelectRounds(rounds);
    }
  });
});

// Wire Post-Game Excel Match Stats Sheet
window.showMatchStatsModal = (winnerTeam, rows, matchOver = false, maxRounds = 3) => {
  const modal = document.getElementById('match-stats-modal');
  const title = document.getElementById('stats-title');
  const tbody = document.getElementById('stats-tbody');
  if (!modal || !tbody) return;
  if (title) {
    title.textContent = matchOver
      ? `🏆 Match_Summary.xlsx — Team ${winnerTeam} Wins Best of ${maxRounds}!`
      : `📊 Round_Summary.xlsx — Team ${winnerTeam} Wins!`;
  }
  tbody.innerHTML = (rows || []).map((r) => `
    <tr style="background:${r.mvp ? '#fef9c3' : '#fff'};">
      <td style="padding:5px 10px;border:1px solid #cbd5e1;font-weight:${r.mvp ? '700' : '500'};">${r.mvp ? '🏆 ' : ''}${r.name}</td>
      <td style="padding:5px 10px;border:1px solid #cbd5e1;color:${r.team === 'A' ? '#d93025' : '#1a73e8'};font-weight:700;">Team ${r.team}</td>
      <td style="padding:5px 10px;border:1px solid #cbd5e1;font-family:Consolas,monospace;">${r.damageDealt}</td>
      <td style="padding:5px 10px;border:1px solid #cbd5e1;font-family:Consolas,monospace;">${r.kos}</td>
      <td style="padding:5px 10px;border:1px solid #cbd5e1;font-family:Consolas,monospace;">${r.accuracy}%</td>
      <td style="padding:5px 10px;border:1px solid #cbd5e1;font-family:Consolas,monospace;">${r.pickups}</td>
    </tr>
  `).join('');
  modal.classList.remove('hidden');
  modal.style.display = 'flex';
};

window.hideMatchStatsModal = () => {
  const modal = document.getElementById('match-stats-modal');
  if (modal) {
    modal.classList.add('hidden');
    modal.style.display = 'none';
  }
};

window.addEventListener('resize', renderer.resizeCanvas);
renderer.resizeCanvas();
bindInput(canvas, net, renderer);

let lastTime = performance.now();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    lastTime = performance.now();
  }
});

function loop(now) {
  if (document.hidden) {
    lastTime = now;
    requestAnimationFrame(loop);
    return;
  }
  const dt = Math.min(0.033, (now - lastTime) / 1000);
  lastTime = now;

  updatePhysics(dt, net);
  renderer.render();
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
