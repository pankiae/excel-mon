export const earthAvatar = {
  id: 'earth',
  name: 'Earth',
  icon: '🪨',
  desc: 'Boulder (14 dmg + knockback) · Q: Rising Mountain Rock',
  colors: {
    primary: '#854d0e',
    secondary: '#d6d3d1',
    particle: '#a8a29e',
    gradient: ['#44403c', '#78716c', '#d6d3d1'],
    shoes: ['#292524', '#1c1917']
  },
  projectile: {
    speed: 980,
    damage: 14
  },
  skill: {
    name: 'Rising Mountain Rock',
    cooldown: 4.0
  },
  audio: {
    // Drop MP3 files into public/avatars/earth/audio/ and reference them here:
    shot: null,
    skill: null
  }
};
