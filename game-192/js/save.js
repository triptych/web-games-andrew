// Saves and settings, on the shared guarded storage.
import { makeSettings, makeSaveSlot, storageAvailable } from '../../lib/core/store.js';
import { SAVE_KEY } from './config.js';
import { serialize, deserialize } from './sim/game.js';

export const settings = makeSettings(SAVE_KEY + '.settings', { sfx: 0.8, music: 0.6, quality: 'auto', calm: false, numbers: true, speed: 1, best: 0, won: false });
export const slot = makeSaveSlot(SAVE_KEY, { serialize, deserialize });
export { storageAvailable };
