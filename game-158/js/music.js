// The music, as notes: two original chip tunes for four voices, the way games sounded in the BBS era.
//   lead   a pulse wave (the tune)         arp    a thin pulse wave playing the chord one sixteenth at a time
//   bass   a triangle wave                 drums  noise: kick, snare, hat
// Pure data and a parser: no audio here (audio.js plays it), so the tests can check every bar adds up.
//
// A bar is 16 sixteenth-note steps. A melody bar is "note:steps" tokens: "e5:4 a4:2 c5:2 -:8" (- is a rest).

const NAMES = { c: 0, 'c#': 1, d: 2, 'd#': 3, e: 4, f: 5, 'f#': 6, g: 7, 'g#': 8, a: 9, 'a#': 10, b: 11 };
/** "a4" -> MIDI 69, "f#5" -> 78. */
export function midi(name) {
    const m = /^([a-g]#?)(\d)$/.exec(name);
    if (!m) throw new Error('bad note ' + name);
    return 12 * (+m[2] + 1) + NAMES[m[1]];
}
export const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

const CHORDS = {
    Am: ['a', 'c', 'e'], F: ['f', 'a', 'c'], C: ['c', 'e', 'g'], G: ['g', 'b', 'd'], E: ['e', 'g#', 'b'],
    Em: ['e', 'g', 'b'], D: ['d', 'f#', 'a'], B7: ['b', 'd#', 'f#'],
};

/** One tune: bars of melody + a chord per bar; the bass, arpeggio and drums follow the chords. */
export const TUNES = {
    // the BBS menus: slow and a little spooky, A minor, 100 bpm
    bbs: {
        bpm: 100, duty: { lead: 0.25, arp: 0.125 }, drums: 'soft', bassStyle: 'walk',
        chords: ['Am', 'F', 'C', 'G', 'Am', 'F', 'E', 'E'],
        lead: ['e5:4 a4:2 c5:2 e5:4 d5:2 c5:2', 'a4:4 c5:2 f5:2 e5:4 c5:4', 'g4:4 c5:2 e5:2 g5:4 e5:2 c5:2', 'd5:4 b4:2 d5:2 g5:6 -:2',
            'a5:4 g5:2 e5:2 c5:4 e5:4', 'f5:4 e5:2 c5:2 a4:4 c5:4', 'b4:4 e5:2 g#5:2 e5:4 b4:4', 'e5:8 -:4 b4:2 g#4:2'],
    },
    // in the Door: a quick march, E minor, 144 bpm
    quest: {
        bpm: 144, duty: { lead: 0.5, arp: 0.125 }, drums: 'drive', bassStyle: 'pump',
        chords: ['Em', 'C', 'G', 'D', 'Em', 'C', 'D', 'B7'],
        lead: ['b4:2 e5:2 g5:2 e5:2 b4:2 e5:2 g5:2 b5:2', 'c5:2 e5:2 g5:2 c6:2 g5:2 e5:2 c5:4', 'b4:2 d5:2 g5:2 d5:2 b4:2 d5:2 g5:4', 'a4:2 d5:2 f#5:2 d5:2 a4:2 d5:2 f#5:2 a5:2',
            'e5:4 g5:2 b5:2 a5:4 g5:2 e5:2', 'g5:4 e5:2 c5:2 e5:4 g5:4', 'f#5:4 a5:2 f#5:2 d5:4 a4:4', 'b4:2 d#5:2 f#5:2 b5:2 a5:4 f#5:4'],
    },
};

/** Parse a melody bar into [{ step, midi, len }]; throws unless it is exactly 16 steps. */
export function parseBar(str) {
    const out = [];
    let step = 0;
    for (const tok of str.trim().split(/\s+/)) {
        const [n, l] = tok.split(':');
        const len = +l;
        if (!(len > 0)) throw new Error('bad length in ' + tok);
        if (n !== '-') out.push({ step, midi: midi(n), len });
        step += len;
    }
    if (step !== 16) throw new Error(`bar "${str}" is ${step} steps, not 16`);
    return out;
}

/** Everything a player needs, per step of the whole loop: { steps, stepSec, at: [ { lead, arp, bass, kick, snare, hat } ] }. */
export function compile(name) {
    const t = TUNES[name];
    const bars = t.lead.length, steps = bars * 16, at = Array.from({ length: steps }, () => ({}));
    for (let b = 0; b < bars; b++) {
        const base = b * 16, tones = CHORDS[t.chords[b]].map((n, i) => midi(n + (i === 0 ? '3' : '4')));
        for (const n of parseBar(t.lead[b])) at[base + n.step].lead = { midi: n.midi, len: n.len };
        const root = tones[0] - 12;                                   // the bass sits an octave under the chord's root
        for (let s = 0; s < 16; s++) {
            const a = at[base + s];
            const arp = [tones[0] + 12, tones[1] + 12, tones[2] + 12, tones[1] + 12][s % 4];
            a.arp = { midi: arp, len: 1 };
            if (t.bassStyle === 'pump') { if (s % 2 === 0) a.bass = { midi: root + (s % 4 === 2 ? 12 : 0), len: 2 }; }
            else if (s % 4 === 0) a.bass = { midi: root + (s === 8 ? 7 : 0), len: 4 };
            if (t.drums === 'drive') { if (s === 0 || s === 8 || s === 10) a.kick = true; if (s === 4 || s === 12) a.snare = true; if (s % 2 === 0) a.hat = true; }
            else { if (s === 0 || s === 8) a.kick = true; if (s === 12) a.snare = true; if (s % 4 === 2) a.hat = true; }
        }
    }
    return { steps, stepSec: 60 / t.bpm / 4, at, duty: t.duty };
}
