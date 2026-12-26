// Saves and settings, on the shared guarded storage. With storage blocked the game plays and just can't remember.
import { makeSettings, makeSaveSlot, storageAvailable } from '../../lib/core/store.js';
import { SAVE_KEY } from './config.js';
import { serialize, deserialize } from './sim/game.js';
export const settings = makeSettings(SAVE_KEY + '.settings', { sfx: 0.8, music: 0.55, voice: 0.95, speed: 1, calm: false, quick: false, big: false, seenCine: false });
export const slot = makeSaveSlot(SAVE_KEY, { serialize, deserialize });
export { storageAvailable };
