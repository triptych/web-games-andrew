// The tutorial: a first fight that walks a new player through every input and checks each one by watching
// the sim (the fighter walked, dashed, blocked, threw …), not the keys. It has the Trainer's shape
// (lessons, i, done, lesson, complete, go, watch, advance), so main draws it in the same panel.
//
// Each lesson can name what the sparring partner does meanwhile (lesson.dummy, a bot dummy mode): it stands
// still, except in the blocking lessons, where it walks in and swings high or low.

import { pointOf } from './sim/match.js';

const SPECIALS = new Set(['N', 'F', 'D', 'U', 'A']);

/** The lessons, in order. need: how many times (or frames, for holds) before it counts. */
export const TUTORIAL = [
    { id: 'fwd', title: 'Walk forward', name: 'Moving', how: 'Hold [FWD] to walk toward your opponent.', need: 30 },
    { id: 'back', title: 'Walk back', name: 'Moving', how: 'Hold [BACK] to walk away.', need: 30 },
    { id: 'jump', title: 'Jump', name: 'Moving', how: 'Press [UP] to jump. Hold [FWD] or [BACK] with it to jump that way.' },
    { id: 'crouch', title: 'Crouch', name: 'Moving', how: 'Hold [DOWN] to crouch.', need: 20 },
    { id: 'dash', title: 'Dash', name: 'Moving', how: 'Tap [FWD] twice, quickly, to dash in.' },
    { id: 'backdash', title: 'Backdash', name: 'Moving', how: 'Tap [BACK] twice, quickly, to dash back out of reach.' },
    { id: 'block', title: 'Block', name: 'Defence', how: 'Your opponent attacks now. Hold [BACK], away from them, to block. Block 2 attacks.', need: 2, dummy: 'poke' },
    { id: 'low', title: 'Block low', name: 'Defence', how: 'Now they attack low. Hold [DOWN] and [BACK] together to block crouching. Block 2.', need: 2, dummy: 'low' },
    { id: 'L', title: 'Light attack', name: 'Attacking', how: 'Press [L]: quick and short.' },
    { id: 'H', title: 'Heavy attack', name: 'Attacking', how: 'Press [H]: slower, but it hits harder.' },
    { id: 'S', title: 'Special', name: 'Attacking', how: 'Press [S] for a special move. Hold a direction with it for the others.' },
    { id: 'throw', title: 'Throw', name: 'Attacking', how: 'Walk right up to your opponent and press [THROW] ([L] and [H] together).' },
    { id: 'super', title: 'Super', name: 'Meter', how: 'The bars under your health are meter. Press [SUPER] ([S] and [H] together) to spend one on a super.' },
    { id: 'tag', title: 'Tag', name: 'Your team', how: 'Press [T] to swap in your partner.' },
    { id: 'assist', title: 'Assist', name: 'Your team', how: 'Press [ASSIST] to call your partner in for one attack.' },
];

export class Tutorial {
    constructor(key, side = 0) {
        this.key = key;
        this.side = side;
        this.tutorial = true;
        this.lessons = TUTORIAL;
        this.i = 0;
        this.done = new Set();
        this.n = 0;                 // progress on the lesson in hand (frames held, or times done)
        this.prev = null;
    }
    get lesson() { return this.lessons[this.i]; }
    get complete() { return this.done.size === this.lessons.length; }
    go(i) { this.i = (i + this.lessons.length) % this.lessons.length; this.n = 0; }
    advance() {
        for (let k = 1; k <= this.lessons.length; k++) {
            const j = (this.i + k) % this.lessons.length;
            if (!this.done.has(this.lessons[j].id)) { this.i = j; this.n = 0; return true; }
        }
        return false;
    }

    /** After every sim step. Returns the lesson passed this step, or null. */
    watch(G) {
        const T = G.teams[this.side], P = pointOf(T), D = pointOf(G.teams[1 - this.side]);
        const pr = this.prev || { st: P.st, mid: P.mid, t: P.t, point: T.point, assist: false };
        const started = P.st === 'attack' && P.mid && (pr.st !== 'attack' || pr.mid !== P.mid || P.t < pr.t) ? P.mid : null;
        const into = (st) => P.st === st && pr.st !== st;
        const assist = T.f.some((f) => f.field === 'assist');
        const l = this.lesson;
        const fx = P.vx * P.face;
        let hit = false;    // this step counts once toward l.need
        switch (l.id) {
            case 'fwd': hit = P.st === 'idle' && P.y === 0 && fx > 0.5; break;
            case 'back': hit = P.st === 'idle' && P.y === 0 && fx < -0.5; break;
            case 'jump': hit = P.y > 30; break;
            case 'crouch': hit = P.st === 'idle' && P.crouch; break;
            case 'dash': hit = into('dash'); break;
            case 'backdash': hit = into('backdash'); break;
            case 'block': case 'low': hit = into('blockstun'); break;
            case 'L': hit = ['L5', 'L2', 'jL'].includes(started); break;
            case 'H': hit = ['H5', 'H2', 'jH'].includes(started); break;
            case 'S': hit = SPECIALS.has(started); break;
            case 'throw': hit = D.st === 'thrown' && D.held === P.id; break;
            case 'super': hit = started === 'sup' || started === 'ult'; break;
            case 'tag': hit = T.point !== pr.point; break;
            case 'assist': hit = assist && !pr.assist; break;
        }
        this.prev = { st: P.st, mid: P.mid, t: P.t, point: T.point, assist };
        if (hit) this.n++;
        if (this.n < (l.need || 1)) return null;
        this.done.add(l.id);
        this.n = 0;
        return l;
    }
}
