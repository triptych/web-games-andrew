/**
 * voices.mjs — the ElevenLabs voice takes for SUPERNOVA SQUADRON, built from the script (js/story.js).
 *
 *   node game-169/dev/audio/voices.mjs            # prints { take: { voice, name, text, ids } } as JSON
 *   node game-169/dev/audio/voices.mjs ids pip-1  # the voice ids of one take, in order
 *
 * One eleven_v4 take holds up to CHUNK lines of one speaker separated by [long pause]; process.py cuts the take at
 * its longest silences and names each clip after the line's `vo` id. Pip has the most lines, so she reads three takes.
 */
import { allLines } from '../../js/story.js';

export const VOICES = {
    pip: { voice: 'Nggzl2QAXh3OijoXD116', name: 'Candy', tag: '[excited, over a radio]' },
    vorgoth: { voice: 'd3qrd1ge6zWDvUxIeXiH', name: 'Final Boss', tag: '[menacing, booming]' },
    ann: { voice: 'DduhIyyKkOosbP8VefhP', name: 'David - Sports Arena Announcer', tag: '[shouting, hyped arena announcer]' },
};

const MOOD = { worry: '[worried, urgent]', cheer: '[cheering, overjoyed]' };
// lines that want something other than the speaker's (or the mood's) usual delivery
const DELIVERY = {
    v_lose1: '[scoffing]', v_lose4: '[cold, slow, menacing]', v_final_hurt: '[shocked, furious]', v_defeat: '[screaming in defeat]',
    v_gameover: '[evil laughter, triumphant]', p_end1: '[softly, then joyful]', p_end2: '[warmly]', p_gameover: '[sad, pleading]',
    p_halfway: '[encouraging]', a_continue: '[dramatic]', a_gameover: '[dramatic, slow]',
};
const CHUNK = 13;

export function takes() {
    const by = {};
    for (const l of allLines()) {
        if (!VOICES[l.who]) throw new Error('no voice for ' + l.who);
        (by[l.who] ||= []).push(l);
    }
    const out = {};
    for (const [who, lines] of Object.entries(by)) {
        const n = Math.ceil(lines.length / CHUNK), size = Math.ceil(lines.length / n);
        for (let i = 0; i < n; i++) {
            const part = lines.slice(i * size, (i + 1) * size);
            out[n > 1 ? `${who}-${i + 1}` : who] = {
                voice: VOICES[who].voice, name: VOICES[who].name, ids: part.map((l) => l.vo),
                text: part.map((l) => `${DELIVERY[l.vo] || MOOD[l.mood] || VOICES[who].tag} ${l.text}`).join(' [long pause] '),
            };
        }
    }
    return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
    const T = takes();
    if (process.argv[2] === 'ids') console.log(T[process.argv[3]].ids.join('\n'));
    else console.log(JSON.stringify(T, null, 1));
}
