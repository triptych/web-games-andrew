/**
 * voices.mjs — the ElevenLabs voice takes for MIDWAY MORTIS, built from the script (js/story.js).
 *
 *   node game-175/dev/audio/voices.mjs            # prints { take: { voice, name, text, ids } } as JSON
 *
 * One eleven_v4 take holds up to CHUNK lines of one speaker separated by [long pause]; process.py cuts the take at
 * its silences and names each clip after the line's `vo` id.
 */
import { allLines } from '../../js/story.js';

export const VOICES = {
    bleak: { voice: 'b1A9OAVD1Yu0SjoFdv4A', name: 'Percival - Gothic Storyteller', tag: '[theatrical, mocking carnival barker]' },
    zola: { voice: 'sssn4wp3AspuK2kvy3Ym', name: 'Enchantress', tag: '[warm, mysterious, gentle]' },
};

const MOOD = { grand: '[booming, grand showman]', angry: '[furious, shouting]', laugh: '[cackling, gleeful]', defeat: '[fading, anguished]' };
const DELIVERY = { z_intro1: '[whispering, conspiratorial]', z_s9: '[softly, emotional]', z_end1: '[awed, softly]', z_end3: '[warmly, smiling]', b_low: '[sing-song, sneering]', b_t3: '[scoffing]' };
const CHUNK = 12;

export function takes() {
    const by = {};
    for (const l of allLines()) (by[l.who] ||= []).push(l);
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

if (import.meta.url === `file://${process.argv[1]}`) console.log(JSON.stringify(takes(), null, 1));
