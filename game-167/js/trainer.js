// Trainer: a lesson plan for any fighter. It walks through the fighter's whole kit, one move at a time, against
// a standing dummy, ending with their signature combo, and checks each step by watching the sim, not the keys.
//
// lessonsFor(key) builds the plan from the fighter's kit; a Trainer follows one plan through a fight:
// watch(G) after every sim step returns the lesson just passed, if any.

import { kitOf, pointOf } from './sim/match.js';

// how each combo part is written in the lesson text
const SHORT = { L2: '↓L', L5: 'L', H5: 'H', H2: '↓H', N: 'S', F: '→S', D: '↓S', U: '←S', A: 'air S', sup: 'S+H', ult: '↓S+H' };

/** The lessons for a fighter: { id, title, name, how, test }. test is 'start' (begin the move) or 'combo'. */
export function lessonsFor(key) {
    const K = kitOf(key);
    const sp = K.sp;
    const L = [
        { id: 'L5', title: 'Light attack', name: K.normals.L5.name, how: 'Press [L].', moves: ['L5'] },
        { id: 'H5', title: 'Heavy attack', name: K.normals.H5.name, how: 'Press [H]. Slower, but it hits harder.', moves: ['H5'] },
        { id: 'L2', title: 'Low attack', name: K.normals.L2.name, how: 'Hold ↓ and press [L]. Lows must be blocked crouching.', moves: ['L2'] },
        { id: 'H2', title: 'Sweep', name: K.normals.H2.name, how: 'Hold ↓ and press [H]. It knocks down.', moves: ['H2'] },
        { id: 'air', title: 'Air attack', name: `${K.normals.jL.name} / ${K.normals.jH.name}`, how: 'Jump with ↑, then press [L] or [H] in the air.', moves: ['jL', 'jH'] },
        { id: 'throw', title: 'Throw', name: K.normals.throw.name, how: 'Walk right up to the dummy, then press [THROW] ([L] and [H] together).', moves: ['throw'] },
        { id: 'N', title: 'Special', name: sp.N.name, how: 'Press [S].', moves: ['N'] },
        { id: 'F', title: 'Forward special', name: sp.F.name, how: 'Hold → (toward the dummy) and press [S].', moves: ['F'] },
        { id: 'D', title: 'Down special', name: sp.D.name, how: 'Hold ↓ and press [S].', moves: ['D'] },
        { id: 'U', title: 'Back special', name: sp.U.name, how: 'Hold ← (away from the dummy) and press [S].', moves: ['U'] },
        { id: 'A', title: 'Air special', name: sp.A.name, how: 'Jump with ↑, then press [S] in the air.', moves: ['A'] },
        { id: 'sup', title: 'Super', name: K.sup.name, how: 'Press [SUPER] ([S] and [H] together). It costs 1 bar.', moves: ['sup'] },
        { id: 'ult', title: 'Ultimate', name: K.ult.name, how: 'Hold ↓ and press [SUPER]. It costs 3 bars.', moves: ['ult'] },
        {
            id: 'combo', title: 'Signature combo', name: K.combo.map((c) => SHORT[c] || c).join(' › '), test: 'combo', combo: K.combo,
            how: 'Land every part in order, pressing each one as the last connects.',
        },
    ];
    for (const l of L) l.test ||= 'start';
    return L;
}

const STRING_GAP = 24;   // steps out of an attack that end a string

/** Is `want` a subsequence of `got`? */
function inOrder(want, got) {
    let i = 0;
    for (const g of got) if (g === want[i]) i++;
    return i >= want.length;
}

export class Trainer {
    constructor(key, side = 0) {
        this.key = key;
        this.side = side;
        this.lessons = lessonsFor(key);
        this.i = 0;
        this.done = new Set();
        this.prev = { st: null, mid: null, t: 0, combo: 0 };
        this.last = null;          // the move most recently started: a shot that lands later counts for it
        this.seq = [];             // the moves that have hit in the current string
        this.calm = 0;             // steps since the player last attacked: a pause ends the string
    }
    get lesson() { return this.lessons[this.i]; }
    get complete() { return this.done.size === this.lessons.length; }
    go(i) {
        this.i = (i + this.lessons.length) % this.lessons.length;
        this.seq = [];
    }
    /** After every sim step. Returns the lesson passed this step, or null. */
    watch(G) {
        const P = pointOf(G.teams[this.side]);
        const D = pointOf(G.teams[1 - this.side]);
        const pr = this.prev;
        let started = null;
        if (P.st === 'attack' && P.mid && (pr.st !== 'attack' || pr.mid !== P.mid || P.t < pr.t)) started = P.mid;
        if (started) this.last = started;
        // the string so far: each hit (a rise of the dummy's combo counter) is credited to the move that caused it.
        // A shot can land after the dummy recovers, so the string runs until the player stops attacking.
        const c = D.combo || 0;
        this.calm = P.st === 'attack' ? 0 : this.calm + 1;
        if (this.calm > STRING_GAP) this.seq = [];
        // (a rise, or a fresh count in the same step the old one ended)
        if (c > 0 && c !== pr.combo) {
            const by = P.st === 'attack' && P.mid ? P.mid : this.last;
            if (by && this.seq[this.seq.length - 1] !== by) this.seq.push(by);
        }
        this.prev = { st: P.st, mid: P.mid, t: P.t, combo: c };
        const l = this.lesson;
        let pass = false;
        if (l.test === 'start') pass = !!started && l.moves.includes(started);
        else if (l.test === 'combo') pass = inOrder(l.combo, this.seq);
        if (!pass) return null;
        this.done.add(l.id);
        this.seq = [];
        return l;
    }
    /** Move to the next lesson not yet passed; false when there is none. */
    advance() {
        for (let k = 1; k <= this.lessons.length; k++) {
            const j = (this.i + k) % this.lessons.length;
            if (!this.done.has(this.lessons[j].id)) { this.i = j; this.seq = []; return true; }
        }
        return false;
    }
}
