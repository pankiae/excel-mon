import { WORLD_W, WORLD_H } from './config.js';

export const state = {
  joined: false,
  myId: null,
  myTeam: 'A',
  myName: '',
  myReady: false,
  phase: 'lobby', // 'lobby' | 'countdown' | 'intro' | 'playing'
  introProgress: 0,
  roundOver: false,
  bossMode: false,
  players: {},
  webProjectiles: [],
  hitEffects: [],
  hoveredCell: { c: 0, r: 0 },
  keys: {},
  mouse: { x: WORLD_W / 2, y: WORLD_H / 2, leftDown: false },
  me: {
    x: 220,
    y: 390,
    vx: 0,
    vy: 0,
    facing: 1,
    hp: 100,
    power: 0,
    onGround: false,
    climbing: false,
    wallCling: 0,
    web: null,
    attacking: false,
    attackTimer: 0,
    attackCooldown: 0,
    webShotCooldown: 0,
    webbedUntil: 0,
    bowPull: 0,
    bowRelease: 0,
    reloadProgress: 1
  }
};
