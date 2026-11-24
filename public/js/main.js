import { createRenderer } from './renderer.js';
import { createNetwork } from './network.js';
import { bindInput } from './input.js';
import { updatePhysics } from './physics.js';

const canvas = document.getElementById('game-canvas');
const viewport = document.getElementById('sheet-viewport');

const renderer = createRenderer(canvas, viewport);
const net = createNetwork();

window.addEventListener('resize', renderer.resizeCanvas);
renderer.resizeCanvas();
bindInput(canvas, net);

let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.033, (now - lastTime) / 1000);
  lastTime = now;

  updatePhysics(dt, net);
  renderer.render();
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
