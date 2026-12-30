/**
 * takes.mjs: the script for the voice takes.   node game-198/dev/audio/takes.mjs [who]
 *
 * Every line a character speaks, in takes of about 20, with a delivery tag whenever
 * the expression changes and a [long pause] between lines. Writes dev/audio/takes.json (what process.py cuts against); with a name, prints that
 * character's prompts.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { STORY } from '../../js/sim/game.js';
import { parseLine } from '../../js/sim/scene.js';
import { voiceKey } from '../../js/voice-key.js';

const HERE = path.dirname(fileURLToPath(import.meta.url)), PER = 22;
const MOOD = {
    mari: { neutral: 'warmly', happy: 'delighted', shy: 'bashful, softly', sad: 'sad, tired', cross: 'indignant' },
    isolde: { neutral: 'crisp, composed', happy: 'warm, amused', shy: 'flustered', sad: 'quiet, sad', cross: 'sharply' },
    tam: { neutral: 'casual, playful', happy: 'grinning, excited', shy: 'shy, softly', sad: 'quiet, serious', cross: 'defensive' },
    odette: { neutral: 'gently, graciously', happy: 'delighted', shy: 'bashful, softly', sad: 'wistful', cross: 'scandalised' },
    oddlot: { neutral: 'kindly, tired', happy: 'beaming' }, grubb: { neutral: 'deadpan', happy: 'fondly' }, pell: { neutral: 'cold, exact', happy: 'softening' },
};
/** What is said aloud: stressed single words in capitals, longer stress left to the actor. */
export const spoken = (t) => t.replace(/\*([^*]+)\*/g, (m, s) => (/^[a-z']+$/i.test(s) && s.length > 2 ? s.toUpperCase() : s)).replace(/^\.\.\.\s*/, '').replace(/\s+/g, ' ');

const lines = {}, seen = new Set();
for (const S of Object.values(STORY)) for (const raw of S.lines) {
    const L = parseLine(raw);
    if (L.kind !== 'say' || !MOOD[L.who] || L.text.includes('{') || !/[a-z]/i.test(L.text)) continue;
    const key = voiceKey(L.who, L.text);
    if (seen.has(key)) continue;
    seen.add(key);
    (lines[L.who] ??= []).push({ key, mood: MOOD[L.who][L.expr], say: spoken(L.text) });
}
const takes = {};
for (const [who, list] of Object.entries(lines)) { const n = Math.ceil(list.length / PER), size = Math.ceil(list.length / n); for (let i = 0; i < n; i++) takes[`${who}-${i + 1}`] = list.slice(i * size, (i + 1) * size); }
fs.writeFileSync(path.join(HERE, 'takes.json'), JSON.stringify(takes, null, 1) + '\n');
let total = 0;
for (const [id, t] of Object.entries(takes)) { const p = t.map((l, i) => (i && t[i - 1].mood === l.mood ? '' : `[${l.mood}] `) + l.say).join(' [long pause] '); total += p.length; if (process.argv[2] && id.startsWith(process.argv[2])) console.log(`--- ${id}\n${p}\n`); else if (!process.argv[2]) console.log(id, t.length, 'lines', p.length, 'chars'); }
if (!process.argv[2]) console.log('total', total);
