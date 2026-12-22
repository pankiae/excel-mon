export const airAvatar = {
  id: 'air',
  name: 'Air',
  icon: '💨',
  desc: 'Mini Cyclone (8 dmg) · Q: Fast Cyclone (3s Spin)',
  colors: {
    primary: '#0d9488',
    secondary: '#ccfbf1',
    particle: '#5eead4',
    gradient: ['#115e59', '#0d9488', '#ccfbf1'],
    shoes: ['#134e4a', '#042f2e']
  },
  projectile: {
    speed: 1520,
    damage: 8
  },
  skill: {
    name: 'Fast Cyclone',
    cooldown: 4.0,
    spinDuration: 3.0
  },
  audio: {
    // Drop MP3 files into public/avatars/air/audio/ and reference them here:
    shot: null,
    skill: null
  }
};
