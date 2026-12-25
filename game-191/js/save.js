// Saves and settings. The profile lives inside the game's save; losing a run never touches it.
import { makeSettings, makeSaveSlot, storageAvailable } from '../../lib/core/store.js';
import { SAVE_KEY } from './config.js';
import { serialize, deserialize } from './sim/game.js';

export const settings = makeSettings(SAVE_KEY + '.settings', { sfx: 0.8, music: 0.55, quality: 'auto', calm: false, numbers: true, touch: 'auto', autofire: 'auto', barks: true });
export const slot = makeSaveSlot(SAVE_KEY, { serialize, deserialize });
export { storageAvailable };
