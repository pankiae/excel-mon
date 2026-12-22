export const waterAvatar = {
  id: 'water',
  name: 'Water',
  icon: '💧',
  desc: 'Water Stream (9 dmg + slow) · Q: 10s Rain & Slip Knockdown',
  colors: {
    primary: '#0284c7',
    secondary: '#bae6fd',
    particle: '#38bdf8',
    gradient: ['#075985', '#0284c7', '#bae6fd'],
    shoes: ['#0c4a6e', '#082f49']
  },
  projectile: {
    speed: 1120,
    damage: 9
  },
  skill: {
    name: 'Rain & Slip Puddle',
    cooldown: 4.0,
    duration: 10.0
  },
  audio: {
    shot: { url: 'avatars/water/audio/shot.mp3?v=2', targetDuration: 0.5, fadeOut: 0.06, gain: 0.95 },
    skill: { url: 'avatars/water/audio/skill.mp3', maxDuration: 6.0, fadeOut: 0.8, gain: 0.65 }
  }
};
