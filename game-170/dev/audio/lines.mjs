// Lists every recorded ("who*:") line in the story data, grouped by speaker, with the file key the game looks up.
//   node dev/audio/lines.mjs            → JSON { who: [{ key, text }] }
//   node dev/audio/lines.mjs cinder     → that speaker's lines joined for one take, separated by [long pause]
// The key is voiceKey(who, text) from js/voice-key.js, so editing a line's text orphans its clip (on purpose).

import * as story from '../../js/sim/data/story.js';
import { NIGHTS_A } from '../../js/sim/data/nights-a.js';
import { NIGHTS_B } from '../../js/sim/data/nights-b.js';
import { voiceKey } from '../../js/voice-key.js';

const out = {};
const seen = new Set();
function walk(v) {
    if (typeof v === 'string') {
        const m = v.match(/^(\w+)(?:\.\w+)?\*: (.*)$/s);
        if (m) {
            const key = voiceKey(m[1], m[2]);
            if (seen.has(key)) return;
            seen.add(key);
            if (m[2].includes('{name}')) throw new Error(`voiced line uses {name}: ${v}`);
            (out[m[1]] ||= []).push({ key, text: m[2] });
        }
    } else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') Object.values(v).forEach(walk);
}
walk(story); walk(NIGHTS_A); walk(NIGHTS_B);

const who = process.argv[2];
if (who) console.log(out[who].map((l) => l.text).join(' [long pause] '));
else console.log(JSON.stringify(out, null, 1));
