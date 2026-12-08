// The dictionary: about 55,000 common English words (SCOWL, see data/WORDLIST-LICENSE.txt).
// Built lazily into a Set the first time a word is checked.

import { WORDS } from './data/words.js';

let SET = null;
export function isWord(w) {
    if (!SET) SET = new Set(WORDS.split(' '));
    return SET.has(w.toLowerCase());
}
