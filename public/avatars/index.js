import { fireAvatar } from './fire/config.js';
import { waterAvatar } from './water/config.js';
import { airAvatar } from './air/config.js';
import { earthAvatar } from './earth/config.js';

export const AVATARS = {
  fire: fireAvatar,
  water: waterAvatar,
  air: airAvatar,
  earth: earthAvatar
};

export function getAvatar(element) {
  return AVATARS[element] || AVATARS.fire;
}
