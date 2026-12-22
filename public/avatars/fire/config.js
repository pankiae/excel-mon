export const fireAvatar = {
  id: 'fire',
  name: 'Fire',
  icon: '🔥',
  desc: 'Wizard Fireball (12 dmg) · Q: Sky Lava Molotov',
  colors: {
    primary: '#ea580c',
    secondary: '#fde047',
    particle: '#fb923c',
    gradient: ['#7f1d1d', '#ea580c', '#fde047'],
    shoes: ['#431407', '#7c2d12']
  },
  projectile: {
    speed: 1280,
    damage: 12
  },
  skill: {
    name: 'Sky Lava Molotov',
    cooldown: 4.0,
    burnDuration: 3.5
  },
  audio: {
    shot: { url: 'avatars/fire/audio/shot.mp3?v=2', targetDuration: 0.5, fadeOut: 0.06, gain: 0.95 },
    skillBurn: { url: 'avatars/fire/audio/skill_burn.mp3?v=2', maxDuration: 3.5, fadeOut: 0.65, gain: 0.95 }
  }
};
