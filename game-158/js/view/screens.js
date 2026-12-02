// Every screen of the BBS, as a pure function: (context) -> { lines, keys, nav, count }.
//   lines  strings, or { t, sel } (a row you can pick), or { t, act } (a row that does something when tapped)
//   keys   the soft keys for the bottom bar: { k: 'P', label: 'Party', act: 'go:party' }
//   nav    { left, right } actions for the arrow keys
//   count  how many pickable rows there are (the UI keeps S.sel inside it)
// Nothing here touches the DOM or changes the game: the UI turns the result into text and buttons, and runs the actions.
// Width W is in columns (38 on a phone, up to 80 on a desktop); every layout is built from it.

import { T, tok, vis, vlen, padR, padL, center, clip, clipv, hr, bar as asciiBar, wrap, box, sideBySide, mmss, num, logo as asciiLogo } from './ascii.js';
import { CLASSES, CLASS_IDS, FACES, FACE_NAMES, BODIES, SHAPES, STORY, EPICS, ZONES, SLOTS, RARITY_NAMES, PROLOGUE, ENDING, BULLETINS, CALLERS } from '../sim/data.js';
import { hgcUnlocked, roster, partyMembers, stats, itemValue, sellValue, xpNeed, trainCost, questView, keycodes, availableEpics, nextStory, partyAvg, fmtDur, qdef } from '../sim/game.js';
import { PARTY_MAX, ROSTER_MAX, ENC_TICKS, REST_SECS, TAVERN_REFRESH, LEGACY, MAX_LEVEL } from '../config.js';

// ---------------------------------------------------------------- graphics: the same screens for the Hercules view
// In the Hercules view (c.gfx) the ASCII art, bars and logo become tokens (see ascii.js `tok`) that the bitmap renderer
// draws over the cells they occupy; the layout in cells is identical, so every screen works in both views.
let GFX = false, HDR = false;
/** rows lines, cols wide; the first carries the picture's token (after pad blank cells), so it draws there. */
function spriteLines(name, cols, rows, pad = 0) {
    const out = [' '.repeat(pad) + tok('spr', name, cols, rows) + ' '.repeat(cols)];
    for (let i = 1; i < rows; i++) out.push(' '.repeat(pad + cols));
    return out;
}
const bar = (f, w, ...rest) => (GFX ? tok('bar', Math.max(0, Math.min(1, +f || 0)).toFixed(3), w, 1) + ' '.repeat(w) : asciiBar(f, w, ...rest));
const logo = (w) => (GFX ? [tok('logo', '', w, 6) + ' '.repeat(w), ...Array.from({ length: 5 }, () => ' '.repeat(w))] : asciiLogo(w));
const ico = (name) => tok('icon', name, 1, 1) + ' ';
const portraitArt = (cls, face) => (GFX ? spriteLines(`p.${cls}.${face % 4}`, 9, 6) : [...FACES[face % FACES.length], ...BODIES[cls]]);
/** A zone's picture, centred (27 x 8 cells), only in the Hercules view. */
const banner = (name, W) => (GFX ? spriteLines('b.' + name, 27, 8, Math.max(0, Math.floor((W - 27) / 2))) : []);
const itemIcon = (it) => (it.slot === 'weapon' ? (it.kind === 'staff' ? 'staff' : 'sword') : it.slot);

const RC = ['', 'c', 'y', 'm', 'o'];                         // colour code by rarity
const rarName = (it) => T(RC[it.rar] || 'h', it.name);
const statStr = (it) => [it.atk && `+${it.atk}atk`, it.mag && `+${it.mag}mag`, it.def && `+${it.def}def`, it.hp && `+${it.hp}hp`].filter(Boolean).join(' ');
const wide = (W) => W >= 60;
const k = (key, label, act, extra) => ({ k: key, label, act, ...extra });
const BACK = (act = 'back') => k('Esc', 'Back', act);

// ---------------------------------------------------------------- shared pieces
/** A pickable row. Wide screens put it on one line; a phone gets two (the name, then the details), both tappable. */
function pickRow(L, i, S, W, first, second) {
    const mark = i === S.sel ? T('h', '>') : ' ';
    if (wide(W) || !second) L.push({ t: mark + first + (second ? ' ' + second : ''), sel: i });
    else { L.push({ t: mark + first, sel: i }); L.push({ t: '  ' + second, sel: i }); }
}
function header(c, sub) {
    const { G, W } = c;
    const left = `${T('h', 'CRYPTDOOR')}${sub ? T('d', ' / ' + sub) : ''}`;
    HDR = true;
    const right = GFX ? `${clip(G.handle, 12)}  ${ico('coin')}${num(G.gold)}  ${ico('key')}${keycodes(G)}/7` : `${clip(G.handle, 12)}  ${num(G.gold)}au  K${keycodes(G)}/7`;
    const gap = Math.max(1, W - vlen(left) - vlen(right));
    return [left + ' '.repeat(gap) + T('y', right), T('d', hr(W, '='))];
}
function hpRow(G, m, W, opt = {}) {
    const s = stats(G, m), name = clip(m.name, wide(W) ? 12 : 9);
    const st = m.st === 'rest' ? T('y', 'zZ ' + mmss(m.restT)) : m.hp <= 0 ? T('r', 'DOWN') : '';
    const bw = wide(W) ? 14 : 8;
    const frac = m.st === 'rest' ? 0 : m.hp / s.hp;
    const col = frac < 0.3 ? 'r' : frac < 0.6 ? 'y' : '';
    const b = bar(frac, bw);
    const hp = m.st === 'rest' ? '' : `${Math.ceil(m.hp)}/${s.hp}`;
    const tag = opt.tag ? ' ' + opt.tag : '';
    const row = `${padR(name, wide(W) ? 12 : 9)} ${CLASSES[m.cls].abbr} L${padR(String(m.lvl), 2)} ${col ? T(col, b) : b} ${padR(hp, 7)}`;
    return clip0(row + (st ? ' ' + st : '') + tag, W);
}
const clip0 = clipv;
function portrait(m) {
    return portraitArt(m.cls, m.face);
}
const statusOf = (m) => ({ party: 'In the party', reserve: m.bench ? 'On the bench' : 'Ready, on the bench', rest: `Resting ${mmss(m.restT)}`, retired: 'Retired' }[m.st]);
const logColour = { story: 'y', good: 'h', bad: 'r', loot: 'c', lvl: 'm', sys: 'd', hit: '' };
function logLines(G, n, W) {
    const out = [];                                   // newest entry last; whole entries only, never half of one
    for (const e of G.log.slice(-n).reverse()) {
        const ls = wrap(e.text, W - 2).map((l) => (e.k && logColour[e.k] ? T(logColour[e.k], '  ' + l) : '  ' + l));
        if (out.length + ls.length > n) break;
        out.unshift(...ls);
    }
    return out;
}
const policyName = { story: 'follow the Story', epic: 'chase Epics', side: 'work the Board', hold: 'hold at the Door' };

// ---------------------------------------------------------------- dial (the first tap), boot (the modem) and login
function dial(c) {
    const { W } = c, L = [''];
    L.push(T('d', 'MODEM EMULATOR v14.4  -  ready'));
    L.push('');
    L.push(T('h', 'AT'));
    L.push(T('h', 'OK'));
    L.push('');
    L.push({ t: 'Tap here or press ' + T('y', 'Enter') + ' to dial', act: 'dial' });
    L.push({ t: T('y', 'ATDT 555-0113'), act: 'dial' });
    L.push('');
    L.push(T('d', clip('(sound on: turn your volume up for the handshake)', W)));
    return { lines: L, keys: [k('Enter', 'Dial in', 'dial', { primary: true })], nav: {}, count: 0 };
}

const BOOT = [
    [0.0, 'ATZ'], [0.5, 'OK', 'h'], [1.0, 'ATDT 555-0113'], [1.8, 'DIALING...', 'd'], [3.6, 'RING... RING...', 'd'],
    [5.4, 'CARRIER 14400', 'y'], [7.6, 'PROTOCOL: LAP-M/V.42BIS', 'd'], [9.2, 'CONNECT 14400/ARQ/V42BIS', 'h'],
];
export const BOOT_END = 11.5;
function boot(c) {
    const { S, W } = c, t = (c.now - S.boot.t0) / 1000, L = [''];
    for (const [at, text, col] of BOOT) if (t >= at) L.push(col ? T(col, text) : text);
    if (GFX && t >= 0.4) L.splice(1, 0, T('d', 'VIDEO: HERCULES GRAPHICS CARD 720x348, MONOCHROME'));
    if (t >= 9.8) {
        L.push('');
        for (const l of logo(W)) L.push(T('h', l));
        L.push('');
        L.push(center(T('y', 'THE CRYPTDOOR BBS'), W));
        if (t >= 10.5) L.push(center(T('d', 'Node 1 of 3  *  14400 baud  *  ANSI'), W));
        if (t >= 11) L.push(center('Sysop: absent since the Midnight Reset', W));
        if (t >= 10.2) for (const l of banner('title', W)) L.push(l);
    }
    if (Math.floor(t * 2) % 2 === 0) L.push(T('h', '_'));
    return { lines: L, keys: [k('Enter', 'Skip', 'bootskip')], nav: {}, count: 0 };
}

function login(c) {
    const { G, S, W } = c, L = [''];
    for (const l of logo(W)) L.push(T('h', l));
    L.push('');
    L.push(center(T('y', 'THE CRYPTDOOR BBS'), W));
    L.push(center(T('d', 'a door-game board for the dead realms'), W));
    for (const l of banner('title', W)) L.push(l);
    L.push(T('d', hr(W)));
    const has = S.hasSave;
    if (has) {
        L.push(`Welcome back, ${T('h', S.saveInfo?.handle || 'Caller')}.`);
        if (S.saveInfo?.ago) L.push(T('d', `Last call: ${S.saveInfo.ago} ago.`));
        L.push('');
        L.push({ t: T('h', '[L]') + ' Log in', act: 'login' });
        L.push({ t: T('h', '[N]') + ' New user application', act: 'newuser' });
    } else {
        L.push('First time calling? Welcome.');
        L.push(T('d', 'Callers register a handle, pick a class and'));
        L.push(T('d', 'go through the Door. The realm plays itself.'));
        L.push('');
        L.push({ t: T('h', '[N]') + ' New user application', act: 'newuser' });
    }
    L.push({ t: T('h', '[C]') + ' Cloud Save (load from another device)', act: 'cloud' });
    L.push({ t: T('h', '[O]') + ' Options', act: 'go:options' });
    L.push('');
    L.push(T('d', 'Pressing a key or tapping a line chooses it.'));
    const keys = [];
    if (has) keys.push(k('L', 'Log in', 'login', { primary: true }));
    keys.push(k('N', 'New user', 'newuser', { primary: !has }), k('C', 'Cloud', 'cloud', { cloud: true }), k('O', 'Options', 'go:options'));
    return { lines: L, keys, nav: {}, count: 0 };
}

// ---------------------------------------------------------------- new user application (character creation)
function create(c) {
    const { S, W } = c, cr = S.create, L = [''];
    const step = cr.step;
    L.push(T('h', `NEW USER APPLICATION  -  ${step}/5`));
    L.push(T('d', hr(W)));
    const keys = [], nav = {};
    let count = 0;
    if (step === 1) {
        L.push('Your handle is how the board knows you.');
        L.push(T('d', '1 to 12 letters, digits, spaces, _ . -'));
        L.push('');
        L.push(`Handle: ${T('h', cr.name || '')}${T('h', '_')}`);
        L.push('');
        if (S.msg) L.push(T('r', S.msg));
        keys.push(k('Enter', 'Next', 'create:next', { primary: true }));
        keys.push(k('Esc', 'Cancel', 'create:cancel'));
    } else if (step === 2) {
        L.push('Choose your class:');
        L.push('');
        CLASS_IDS.forEach((id, i) => {
            const cl = CLASSES[id];
            L.push({ t: `${i === S.sel ? T('h', '>') : ' '} ${padR(cl.name, 8)} ${T(i === S.sel ? 'h' : 'd', cl.role)}`, sel: i });
        });
        count = CLASS_IDS.length;
        const id = CLASS_IDS[Math.min(S.sel, count - 1)], cl = CLASSES[id];
        cr.cls = id;
        L.push('');
        const art = portraitArt(id, cr.face).map((l) => T('h', l));
        const info = [T('y', cl.name), ...wrap(cl.blurb, Math.max(14, W - 13)), '', ...wrap(cl.skill, Math.max(14, W - 13))];
        for (const l of sideBySide(art, info, 10, 2)) L.push(l);
        keys.push(k('Enter', 'Pick', 'create:next', { primary: true }), k('Esc', 'Back', 'create:back'));
        nav.up = nav.down = null;
    } else if (step === 3) {
        L.push('Pick a face:');
        L.push('');
        FACE_NAMES.forEach((n, i) => L.push({ t: `${i === S.sel ? T('h', '>') : ' '} ${n}`, sel: i }));
        count = FACE_NAMES.length;
        cr.face = Math.min(S.sel, count - 1);
        L.push('');
        for (const l of portraitArt(cr.cls, cr.face)) L.push('   ' + T('h', l));
        keys.push(k('Enter', 'Pick', 'create:next', { primary: true }), k('Esc', 'Back', 'create:back'));
    } else if (step === 4) {
        const used = Object.values(cr.pts).reduce((a, b) => a + b, 0), left = 6 - used;
        L.push(`Spend 6 points. ${T('y', left + ' left')}`);
        L.push('');
        const rows = [['hp', 'Vitality', '+5 max HP each'], ['atk', 'Strength', '+1 attack each'], ['def', 'Guard', '+1 defense each'], ['mag', 'Arcana', '+1 magic each']];
        rows.forEach(([id, name, note], i) => {
            const mark = `${i === S.sel ? T('h', '>') : ' '} ${padR(name, 9)} `;
            const val = ` ${padL(String(cr.pts[id]), 2)} `, tail = wide(W) ? ' ' + clip(note, Math.max(0, W - 28)) : '';
            // the buttons are part of the row: [ - ] and [ + ] each do their own row's stat, whatever is selected
            L.push({ t: mark + '[ - ]' + val + '[ + ]' + tail, sel: i, tall: true,
                parts: [{ t: mark }, { t: T('h', '[ - ]'), act: 'create:dec:' + i }, { t: val }, { t: T('h', '[ + ]'), act: 'create:inc:' + i }, { t: T('d', tail) }] });
        });
        count = rows.length;
        L.push('');
        if (!wide(W)) L.push(T('d', rows[Math.min(S.sel, rows.length - 1)][2]));
        L.push(T('d', 'Tap [ - ] and [ + ] to spend points.'));
        keys.push(k('+', '+', 'create:inc', { code: '+', hidden: true }), k('-', '-', 'create:dec', { code: '-', hidden: true }), k('Enter', 'Next', 'create:next', { primary: true }), k('Esc', 'Back', 'create:back'));
    } else {
        L.push('Check your application:');
        L.push('');
        for (const l of cardBox({ name: cr.name, cls: cr.cls, face: cr.face, lvl: 1, pts: cr.pts }, W, true)) L.push(l);
        if (S.msg) L.push(T('r', S.msg));
        keys.push(k('Enter', 'Register', 'create:next', { primary: true }), k('Esc', 'Back', 'create:back'));
    }
    return { lines: L, keys, nav, count };
}

/** A small card for a hero who does not exist yet. */
function cardBox(o, W, preview) {
    const cl = CLASSES[o.cls], p = o.pts || {};
    const art = portraitArt(o.cls, o.face).map((l) => T('h', l));
    const base = { hp: cl.hp + (p.hp || 0) * 5, atk: cl.atk + (p.atk || 0), def: cl.def + (p.def || 0), mag: cl.mag + (p.mag || 0) };
    const info = [T('y', `${o.name || '?'} the ${cl.name}`), `Level ${o.lvl}`, `HP ${base.hp}  ATK ${base.atk}`, `DEF ${base.def}  MAG ${base.mag}`, '', ...wrap(cl.skill, Math.max(10, Math.min(W, 52) - 17)).map((l) => T('d', l))];
    void preview;
    return box('CARD', sideBySide(art, info, 10, 2), Math.min(W, 52));
}

// ---------------------------------------------------------------- the BBS main menu
function bbs(c) {
    const { G, S, W } = c, L = [''];
    if (W >= 48) for (const l of logo(W)) L.push(T('h', l));
    else for (const l of box('CRYPTDOOR BBS', [center(T('d', 'the dead realms, node 1 of 3'), W - 4)], W)) L.push(T('h', l));
    L.push(center(T('y', 'MAIN MENU'), W));
    L.push(T('d', hr(W, '=')));
    L.push(`Logged in as ${T('h', G.handle)}.  Node 1 of 3.`);
    const unread = S.mail ? 1 : 0;
    if (unread) L.push({ t: T('y', '*** You have mail waiting! ***') + ' [M]', act: 'go:away' });
    L.push('');
    L.push({ t: T('h', '[D]') + ' Enter the Door: CRYPTDOOR', act: 'go:door' });
    L.push({ t: T('h', '[B]') + ' Bulletins: the story so far', act: 'go:story' });
    L.push({ t: T('h', '[W]') + " Who's online", act: 'go:who' });
    L.push({ t: T('h', '[C]') + ' Cloud Save', act: 'cloud' });
    L.push({ t: T('h', '[O]') + ' Options', act: 'go:options' });
    L.push({ t: T('h', '[G]') + ' Goodbye (hang up)', act: 'logoff' });
    L.push('');
    L.push(T('d', hr(W)));
    L.push(T('y', 'SYSTEM NEWS'));
    const n = BULLETINS.length, i0 = Math.floor(G.t / 600) % n;
    for (let i = 0; i < 3; i++) for (const l of wrap(BULLETINS[(i0 + i) % n], W - 2)) L.push(T('d', '  ' + l));
    const keys = [k('D', 'The Door', 'go:door', { primary: true }), k('B', 'Bulletins', 'go:story'), k('W', 'Who', 'go:who'), k('C', 'Cloud', 'cloud', { cloud: true }), k('O', 'Options', 'go:options'), k('G', 'Hang up', 'logoff')];
    if (unread) keys.splice(1, 0, k('M', 'Mail', 'go:away'));
    return { lines: L, keys, nav: {}, count: 0 };
}

function who(c) {
    const { G, W } = c, L = [...header(c, 'WHO'), ''];
    L.push(T('y', "WHO'S ONLINE"));
    L.push(T('d', hr(W)));
    L.push(`${padR('Node', 5)}${padR('Handle', 14)}Doing`);
    L.push(`${padR('1', 5)}${padR(clip(G.handle, 13), 14)}${T('h', 'In the Door: CRYPTDOOR')}`);
    const n = CALLERS.length;
    for (let i = 0; i < 2; i++) {
        const nm = CALLERS[(Math.floor(G.t / 1800) + i * 5) % n];
        L.push(`${padR(String(i + 2), 5)}${padR(clip(nm, 13), 14)}${T('d', ['Reading mail', 'Idle at the main menu', 'Downloading', 'Chatting with the Sysop'][(Math.floor(G.t / 900) + i) % 4])}`);
    }
    L.push('');
    L.push(T('y', 'YOUR PARTY, IN THE DOOR'));
    for (const m of roster(G)) L.push(`  ${padR(clip(m.name, 13), 14)}${CLASSES[m.cls].abbr} L${m.lvl}  ${T('d', statusOf(m))}`);
    return { lines: L, keys: [BACK('go:bbs')], nav: {}, count: 0 };
}

// ---------------------------------------------------------------- the door: the main dashboard
function door(c) {
    const { G, S, W } = c, L = [...header(c, 'door')];
    const wd = wide(W);
    // party
    const party = partyMembers(G);
    L.push(T('h', 'PARTY') + T('d', `  ${party.length}/${PARTY_MAX}`) + (G.waiting ? T('r', '  all at the Inn: waiting') : ''));
    for (const m of party) L.push({ t: hpRow(G, m, W), act: 'card:' + m.id });
    if (!party.length) L.push(T('d', '  (nobody is out)'));
    const others = roster(G).filter((m) => m.st !== 'party');
    for (const m of others.slice(0, 3)) L.push({ t: T('d', hpRow(G, m, W, { tag: m.st === 'rest' ? '' : m.bench ? 'bench' : 'ready' })), act: 'card:' + m.id });
    if (others.length > 3) L.push(T('d', `  ...and ${others.length - 3} more at the Inn and on the bench`));
    L.push(T('d', hr(W)));
    // quest
    const qv = questView(G);
    if (qv) {
        const kind = { story: 'STORY', epic: 'EPIC', side: 'JOB' }[qv.kind];
        L.push(`${T('y', kind)} ${T('h', clip(qv.name, W - 8))}`);
        L.push(`${T('d', clip(`Stage ${qv.stage + 1}/${qv.stages}: ${qv.stageName}`, W - 1))}`);
        const bw = Math.max(10, Math.min(30, W - 18));
        const fights = qv.bossReady ? T('r', 'BOSS NEXT') : `${qv.enc}/${qv.encMax}`;
        L.push(`Fights ${bar(qv.enc / qv.encMax, bw)} ${fights}`);
        L.push(`${T('d', 'Next   ')} ${bar(G.waiting ? 0 : qv.timer / ENC_TICKS, bw, '=', ' ')} ${G.waiting ? T('d', 'waiting') : (ENC_TICKS - qv.timer) + 's'}`);
    } else L.push(T('y', 'At the Door') + T('d', ' - no quest running. Pick one in [Q].'));
    L.push(T('d', hr(W)));
    // the last fight: the foes in art, then what happened
    const last = G.last;
    if (last) {
        const per = 12, n = Math.max(1, Math.min(last.foes.length, Math.floor((W + 1) / per)));
        const rows = GFX ? ['', '', '', '', '', ''] : ['', '', '', '', ''], nameRow = GFX ? 4 : 3, barRow = nameRow + 1;
        for (let i = 0; i < n; i++) {
            const f = last.foes[i], dead = f.hp <= 0;
            if (GFX) {                                   // a 99 x 56 pixel picture in four rows (a defeated foe is a dithered ghost)
                rows[0] += padR(tok('spr', 'f.' + f.a + (dead ? '!dim' : ''), 11, 4) + ' '.repeat(11), per);
                for (let r = 1; r < 4; r++) rows[r] += ' '.repeat(per);
            } else {
                const art = SHAPES[f.a] || SHAPES.slime;
                for (let r = 0; r < 3; r++) rows[r] += padR(dead ? T('d', art[r]) : T(f.boss ? 'r' : '', art[r]), per);
            }
            rows[nameRow] += padR(T(dead ? 'd' : '', clip(f.n, 11)), per);
            rows[barRow] += padR(dead ? T('d', 'defeated') : bar(f.hp / f.max, 11), per);
        }
        for (const r of rows) L.push(r);
        const age = G.t - last.t;
        const res = last.won ? T('h', `VICTORY  +${last.xp}xp +${last.gold}g`) : last.wiped ? T('r', 'DEFEAT') : T('y', 'a draw');
        L.push(res + T('d', `  ${age}s ago, ${last.rounds} rounds`) + (last.drops.length ? '  ' + T('c', clip(last.drops[0], Math.max(8, W - 34))) : ''));
        for (const l of last.lines.slice(-(wd ? 4 : 3))) L.push(T('d', '  ' + clip(l, W - 2)));
    } else L.push(T('d', '  ... the first fight is moments away ...'));
    L.push(T('d', hr(W)));
    L.push(T('h', 'LOG'));
    for (const l of logLines(G, wd ? 6 : 6, W)) L.push(l);
    const keys = [k('P', 'Party', 'go:party'), k('Q', 'Quests', 'go:quests'), k('I', 'Pack', 'go:inv'), k('N', 'Inn', 'go:inn'), k('S', 'Story', 'go:story'), k('H', 'Hall', 'go:hall'), k('O', 'Options', 'go:options'), k('X', 'BBS', 'go:bbs')];
    void S;
    return { lines: L, keys, nav: {}, count: 0 };
}

// ---------------------------------------------------------------- party
export function partyList(G) { return roster(G); }
function party(c) {
    const { G, S, W } = c, L = [...header(c, 'party')];
    const list = partyList(G);
    L.push(T('h', 'ROSTER') + T('d', `  ${list.length}/${ROSTER_MAX}   party ${G.party.length}/${PARTY_MAX}   legacy +${Math.round(Math.min(LEGACY.cap, G.legacy * LEGACY.per) * 100)}%`));
    L.push(T('d', hr(W)));
    list.forEach((m, i) => {
        const tag = m.st === 'party' ? T('h', 'PARTY') : m.st === 'rest' ? T('y', 'REST') : m.hp > 0 ? T('c', m.bench ? 'BENCH' : 'READY') : T('r', 'DOWN');
        const sx = stats(G, m), fr = m.st === 'rest' ? 0 : m.hp / sx.hp, col = fr < 0.3 ? 'r' : fr < 0.6 ? 'y' : '';
        const b = bar(fr, wide(W) ? 14 : 10), hpTxt = m.st === 'rest' ? 'resting ' + mmss(m.restT) : `${Math.ceil(m.hp)}/${sx.hp}`;
        pickRow(L, i, S, W, `${padR(clip(m.name, 12), 12)} ${CLASSES[m.cls].abbr} L${padR(String(m.lvl), 2)} ${tag}`, `${col && m.st !== 'rest' ? T(col, b) : b} ${hpTxt}`);
    });
    const count = list.length;
    const m = list[Math.min(S.sel, count - 1)];
    L.push(T('d', hr(W)));
    const keys = [];
    if (m) {
        L.push(`${T('h', m.name)} the ${CLASSES[m.cls].name}, level ${m.lvl}. ${statusOf(m)}.`);
        L.push(T('d', clip(CLASSES[m.cls].skill, W)));
        if (m.rested > 0) L.push(T('c', `Well rested: +10% damage, +25% xp for ${m.rested} fights.`));
        if (m.fat >= 60) L.push(T('y', `Tired (${Math.round(m.fat)}%): hits softer when it reaches 80%.`));
        if (m.st === 'reserve') keys.push(k('A', 'Add', 'p:add'));
        if (m.st === 'party') keys.push(k('S', 'Sit out', 'p:bench'));
        if (m.st === 'party' || m.st === 'reserve') keys.push(k('R', 'Rest', 'p:rest'));
        if (m.st === 'rest') keys.push(k('W', `Wake ${Math.max(10, m.lvl * 8)}g`, 'p:wake'));
        if (m.st !== 'rest' && m.lvl < MAX_LEVEL) keys.push(k('T', m.trained ? 'Studied' : `Study ${trainCost(m)}g`, 'p:train'));
        keys.push(k('C', 'Card', 'p:card', { primary: true }));
        if (!m.mc) keys.push(k('X', 'Retire', 'p:retire'));
    }
    keys.push(k('G', 'Gear up', 'p:gearup'), k('N', 'Inn', 'go:inn'), BACK('go:door'));
    return { lines: L, keys, nav: {}, count };
}

// ---------------------------------------------------------------- the character card
export function cardLines(G, m, W, selSlot) {
    const s = stats(G, m), cl = CLASSES[m.cls], L = [];
    const art = portrait(m).map((l) => T('h', l));
    const hpw = wide(W) ? 18 : 12;
    const info = [
        T('y', `${m.name} the ${cl.name}`) + (m.mc ? T('d', ' (you)') : ''),
        `Level ${m.lvl}   ${T('d', statusOf(m))}`,
        `${GFX ? ico('heart') + '  ' : 'HP  '}${bar(m.hp / s.hp, hpw)} ${Math.ceil(m.hp)}/${s.hp}`,
        `${GFX ? ico('star') + '  ' : 'XP  '}${bar(m.lvl >= MAX_LEVEL ? 1 : m.xp / xpNeed(m.lvl), hpw)}`,
        `${GFX ? ico('zz') + '  ' : 'FAT '}${bar(m.fat / 100, hpw)} ${Math.round(m.fat)}%`,
        GFX ? `${ico('sword')}${s.atk.toFixed(0)}  ${ico('shield')}${s.def.toFixed(0)}  ${ico('staff')}${s.mag.toFixed(0)}` : `ATK ${s.atk.toFixed(0)}  DEF ${s.def.toFixed(0)}  MAG ${s.mag.toFixed(0)}`,
    ];
    const inner = Math.min(W, 60) - 4;
    const top = wide(W) ? sideBySide(art, info, 10, 2) : [...art.map((l) => center(l, inner)), ...info];
    L.push(...box('CHARACTER CARD', top, Math.min(W, 60)));
    void selSlot;
    return { head: L };
}
function card(c) {
    const { G, S, W } = c, L = [...header(c, 'card')];
    const list = partyList(G);
    const m = G.mem[S.cardId] || list[0];
    if (!m) return { lines: [...L, 'Nobody here.'], keys: [BACK()], nav: {}, count: 0 };
    const { head } = cardLines(G, m, W, S.sel);
    L.push(...head);
    L.push(T('h', 'GEAR') + T('d', '  (tap a slot)'));
    SLOTS.forEach((sl, i) => {
        const it = m.eq[sl];
        pickRow(L, i, S, W, `${GFX ? ico(it ? itemIcon(it) : sl === 'weapon' ? 'sword' : sl) : ''}${padR(sl.toUpperCase(), 7)} ${it ? rarName(it) : T('d', '(empty)')}`, it ? T('d', `L${it.lvl} ${statStr(it)}`) : '');
    });
    L.push('');
    L.push(T('d', clip(m.bio || '', W)));
    L.push(T('d', `Kills ${m.kills}   Joined at ${fmtDur(m.joined)}`));
    const keys = [k('E', 'Equip', 'c:gear', { primary: true }), k('U', 'Unequip', 'c:unequip'), k('<', 'Prev', 'c:prev', { code: 'Left' }), k('>', 'Next', 'c:next', { code: 'Right' })];
    if (m.st === 'reserve') keys.push(k('A', 'Add', 'p:add2'));
    if (m.st === 'party') keys.push(k('S', 'Sit out', 'p:bench2'));
    keys.push(BACK());
    return { lines: L, keys, nav: { left: 'c:prev', right: 'c:next' }, count: 3 };
}

// ---------------------------------------------------------------- pack and gear
const sortedPack = (G) => G.inv.slice().sort((a, b) => b.rar - a.rar || b.lvl - a.lvl || a.id - b.id);
export { sortedPack };
export function bestFit(G, it) {
    let best = null, gain = -1e9;
    for (const m of roster(G)) { const g = itemValue(m, it) - itemValue(m, m.eq[it.slot]); if (g > gain) { gain = g; best = m; } }
    return { m: best, gain };
}
function inv(c) {
    const { G, S, W } = c, L = [...header(c, 'pack')];
    const items = sortedPack(G);
    L.push(T('h', 'PACK') + T('d', `  ${items.length}/40   auto-equip ${G.opts.autoEquip ? 'ON' : 'off'}   auto-sell ${G.opts.sellMax < 0 ? 'off' : '<= ' + RARITY_NAMES[G.opts.sellMax]}`));
    L.push(T('d', hr(W)));
    if (!items.length) L.push(T('d', '  The pack is empty. Loot from fights lands here.'));
    items.forEach((it, i) => pickRow(L, i, S, W, `${T('d', padR(it.slot.slice(0, 3).toUpperCase(), 4))}${rarName(it)}`, T('d', `L${it.lvl} ${statStr(it)}`)));
    const count = items.length, it = items[Math.min(S.sel, count - 1)];
    L.push(T('d', hr(W)));
    const keys = [];
    if (it) {
        const { m, gain } = bestFit(G, it);
        const info = [...wrap(it.name, Math.max(12, W - (GFX ? 7 : 0))).map((l) => T(RC[it.rar] || 'h', l)), T('d', `${RARITY_NAMES[it.rar]} ${it.slot}, level ${it.lvl}.`), T('d', `Sells for ${sellValue(it)}g.`)];
        if (GFX) L.push(...sideBySide(spriteLines('i.' + (it.slot === 'weapon' ? (it.kind === 'staff' ? 'staff' : 'blade') : it.slot), 5, 3), info, 6, 1));
        else { for (const l of wrap(it.name, W)) L.push(T(RC[it.rar] || 'h', l)); L.push(T('d', `${RARITY_NAMES[it.rar]} ${it.slot}, level ${it.lvl}. Sells for ${sellValue(it)}g.`)); }
        if (m) L.push(gain > 0 ? T('h', `Best on ${m.name}: +${gain.toFixed(0)} value`) : T('d', `No one gains from it (${m.name}: ${gain.toFixed(0)})`));
        keys.push(k('E', 'Equip', 'i:equip', { primary: true }), k('H', 'Hero', 'i:hero'), k('S', `Sell ${sellValue(it)}g`, 'i:sell'));
    }
    keys.push(k('G', 'Gear up', 'i:gearup'), k('J', 'Sell junk', 'i:junk'), k('Y', 'Auto-equip', 'i:autoequip'), k('T', 'Auto-sell', 'i:autosell'), BACK('go:door'));
    return { lines: L, keys, nav: {}, count };
}
function gear(c) {            // pick something for one hero's slot: S.gear = { mid, slot }
    const { G, S, W } = c, L = [...header(c, 'gear')];
    const m = G.mem[S.gear.mid], slot = SLOTS[S.gear.slot];
    L.push(`${T('y', m.name)}: choose ${slot.toUpperCase()}`);
    L.push(T('d', hr(W)));
    const cur = m.eq[slot];
    L.push(`Wearing: ${cur ? rarName(cur) + T('d', ' ' + statStr(cur)) : T('d', '(nothing)')}`);
    const items = sortedPack(G).filter((x) => x.slot === slot);
    items.forEach((it, i) => {
        const g = itemValue(m, it) - itemValue(m, cur);
        pickRow(L, i, S, W, rarName(it), `${T('d', 'L' + it.lvl + ' ' + statStr(it))} ${g > 0 ? T('h', '+' + g.toFixed(0)) : T('r', g.toFixed(0))}`);
    });
    if (!items.length) L.push(T('d', `  No ${slot} in the pack.`));
    return { lines: L, keys: [k('Enter', 'Equip', 'g:equip', { primary: true }), BACK()], nav: {}, count: items.length };
}
function equipto(c) {         // pick a hero for the item chosen in the pack: S.itemId
    const { G, S, W } = c, L = [...header(c, 'equip')];
    const it = G.inv.find((x) => x.id === S.itemId);
    if (!it) return { lines: [...L, 'That item is gone.'], keys: [BACK()], nav: {}, count: 0 };
    L.push(`Give ${rarName(it)} ${T('d', statStr(it))} to:`);
    L.push(T('d', hr(W)));
    const list = roster(G);
    list.forEach((m, i) => {
        const g = itemValue(m, it) - itemValue(m, m.eq[it.slot]), cur = m.eq[it.slot];
        pickRow(L, i, S, W, `${padR(clip(m.name, 12), 13)}${CLASSES[m.cls].abbr} ${g > 0 ? T('h', padL('+' + g.toFixed(0), 5)) : T('r', padL(g.toFixed(0), 5))}`, T('d', clip(cur ? 'now: ' + cur.name : 'now: nothing', W - 2)));
    });
    return { lines: L, keys: [k('Enter', 'Give', 'e:give', { primary: true }), BACK()], nav: {}, count: list.length };
}

// ---------------------------------------------------------------- quests
function quests(c) {
    const { G, S, W } = c, L = [...header(c, 'quests')];
    const tabs = ['Story', 'Epic', 'Board'];
    L.push(tabs.map((t, i) => (i === S.tab ? T('h', `[${i + 1}:${t}]`) : T('d', ` ${i + 1}:${t} `))).join(' '));
    L.push(T('d', 'policy: ') + T('y', policyName[G.policy]));
    if (!hgcUnlocked(G)) L.push(T('y', 'First quest reward: the Hercules graphics display.'));
    L.push(T('d', hr(W)));
    const qv = questView(G);
    L.push(qv ? `${T('y', 'Now:')} ${clip(qv.name, W - 6)}` : T('d', 'Now: nothing; the party waits.'));
    L.push(T('d', hr(W)));
    const keys = [];
    let count = 0;
    if (S.tab === 0) {
        const nx = nextStory(G);
        STORY.forEach((ch, i) => {
            const done = G.done[ch.id], cur = nx?.id === ch.id;
            const mark = done ? T('h', '[X]') : cur ? T('y', '[>]') : T('d', '[ ]');
            L.push({ t: `${i === S.sel ? T('h', '>') : ' '}${mark} ${i + 1}. ${clip(ch.name, W - 16)}${T('d', ' Lv' + ch.minLvl + '+')}`, sel: i });
        });
        count = STORY.length;
        const ch = STORY[Math.min(S.sel, count - 1)];
        L.push(T('d', hr(W)));
        if (nx?.id === ch.id || G.done[ch.id]) for (const l of banner(ZONES[ch.zone].id, W)) L.push(l);
        for (const l of wrap(G.done[ch.id] ? ch.outro : (nx?.id === ch.id || G.done[ch.id]) ? ch.intro : 'Locked. Clear the earlier chapters first.', W)) L.push(T('d', l));
        if (nx?.id === ch.id) { const pr = G.prog['story:' + ch.id]; if (pr) L.push(T('y', `Progress: stage ${pr.stage + 1}/3, ${pr.enc} fights`)); keys.push(k('Enter', G.quest?.id === ch.id ? 'Running' : 'Start', 'q:start', { primary: true })); }
    } else if (S.tab === 1) {
        EPICS.forEach((e, i) => {
            const open = G.done[e.unlock], done = G.done[e.id];
            const mark = done ? T('h', '[X]') : open ? T('y', '[>]') : T('d', '[ ]');
            L.push({ t: `${i === S.sel ? T('h', '>') : ' '}${mark} ${clip(e.name, W - 14)}${T('d', ' Lv' + e.minLvl + '+')}`, sel: i });
        });
        count = EPICS.length;
        const e = EPICS[Math.min(S.sel, count - 1)];
        L.push(T('d', hr(W)));
        const open = G.done[e.unlock], done = G.done[e.id];
        if (open || done) for (const l of banner(ZONES[e.zone].id, W)) L.push(l);
        for (const l of wrap(done ? e.outro : open ? e.intro : `Opens after chapter ${STORY.findIndex((s) => s.id === e.unlock) + 1}: ${STORY.find((s) => s.id === e.unlock).name}.`, W)) L.push(T('d', l));
        L.push(T('y', `Reward: ${e.item.n} (legendary ${e.item.slot})`));
        if (open && !done) keys.push(k('Enter', G.quest?.id === e.id ? 'Running' : 'Start', 'q:start', { primary: true }));
    } else {
        G.board.forEach((b, i) => pickRow(L, i, S, W, `${T('y', 'L' + padR(String(b.lvl), 2))} ${b.name}`, T('d', `${b.stages[0].enc} fights  `) + T('h', num(b.gold) + 'g')));
        count = G.board.length;
        const b = G.board[Math.min(S.sel, count - 1)];
        L.push(T('d', hr(W)));
        if (b) {
            L.push(`${T('h', b.name)} in ${ZONES[b.zone].place}`);
            L.push(T('d', `${b.stages[0].enc} fights, recommended level ${b.lvl}. Pays ${b.gold}g and some xp.`));
            L.push(T('d', `Your party averages level ${partyAvg(G).toFixed(1)}.`));
            keys.push(k('Enter', 'Start', 'q:start', { primary: true }));
        }
    }
    keys.push(k('P', 'Policy', 'q:policy'), k('X', 'Hold', 'q:abandon'), k('<', 'Prev tab', 'q:prev', { code: 'Left' }), k('>', 'Next tab', 'q:next', { code: 'Right' }), BACK('go:door'));
    return { lines: L, keys, nav: { left: 'q:prev', right: 'q:next' }, count };
}

// ---------------------------------------------------------------- the Inn: rest, recruit
function inn(c) {
    const { G, S, W } = c, L = [...header(c, 'inn')];
    L.push(T('h', 'THE INN') + T('d', `   new faces in ${mmss(G.tavernT)}`));
    for (const l of banner('inn', W)) L.push(l);
    L.push(T('d', hr(W)));
    const resting = roster(G).filter((m) => m.st === 'rest');
    L.push(T('y', 'RESTING') + T('d', ` (${REST_SECS}s each)`));
    if (!resting.length) L.push(T('d', '  Nobody. Rest a tired hero from the Party screen.'));
    for (const m of resting) L.push(`  ${padR(clip(m.name, 12), 13)}${CLASSES[m.cls].abbr} L${padR(String(m.lvl), 2)} ${bar(1 - m.restT / 150, 10, '=', ' ')} ${mmss(m.restT)}`);
    L.push(T('d', hr(W)));
    L.push(T('y', 'AT THE BAR') + T('d', `   roster ${roster(G).length}/${ROSTER_MAX}`));
    G.tavern.forEach((cd, i) => {
        L.push({ t: `${i === S.sel ? T('h', '>') : ' '}${padR(clip(cd.name, 12), 13)}${CLASSES[cd.cls].abbr} L${padR(String(cd.lvl), 2)} ${T(G.gold >= cd.cost ? 'h' : 'r', padL(num(cd.cost) + 'g', 6))}`, sel: i });
    });
    const count = G.tavern.length, cd = G.tavern[Math.min(S.sel, count - 1)];
    L.push(T('d', hr(W)));
    const keys = [];
    if (cd) {
        const art = portraitArt(cd.cls, cd.face).map((l) => T('h', l));
        const info = [T('y', `${cd.name} the ${CLASSES[cd.cls].name}`), `Level ${cd.lvl}`, ...wrap(cd.bio, Math.max(14, W - 13)), ...wrap(CLASSES[cd.cls].skill, Math.max(14, W - 13)).map((l) => T('d', l))];
        for (const l of sideBySide(art, info, 10, 2)) L.push(l);
        keys.push(k('Enter', `Hire ${num(cd.cost)}g`, 'n:hire', { primary: true }));
    }
    const rr = 20 + Math.round(partyAvg(G) * 4);
    keys.push(k('R', `New faces ${rr}g`, 'n:reroll'), k('P', 'Party', 'go:party'), BACK('go:door'));
    return { lines: L, keys, nav: {}, count };
}

// ---------------------------------------------------------------- story (bulletins) and the Hall
function story(c) {
    const { G, S, W } = c, L = [...header(c, 'bulletins')];
    L.push(T('h', 'BULLETINS') + T('d', `   keycodes ${keycodes(G)}/7${G.won ? '   THE BOARD IS RESTORED' : ''}`));
    L.push(T('d', hr(W)));
    const rows = [{ n: 'Prologue: the Midnight Reset', t: PROLOGUE.slice(1).join(' '), z: 'title' }];
    STORY.forEach((ch, i) => {
        if (G.done[ch.id]) rows.push({ n: `${i + 1}. ${ch.name} (cleared)`, t: `${ch.intro}\n\n${ch.outro}`, z: ZONES[i].id });
        else if (G.quest?.id === ch.id || (G.prog['story:' + ch.id])) rows.push({ n: `${i + 1}. ${ch.name} (in progress)`, t: ch.intro, z: ZONES[i].id });
        else if (nextStory(G)?.id === ch.id) rows.push({ n: `${i + 1}. ${ch.name} (next)`, t: ch.intro, z: ZONES[i].id });
        else rows.push({ n: `${i + 1}. ???`, t: 'This bulletin has not been posted yet.' });
    });
    if (G.won) rows.push({ n: 'Epilogue: the new Sysop', t: ENDING.join(' '), z: 'root' });
    rows.forEach((r, i) => L.push({ t: `${i === S.sel ? T('h', '>') : ' '}${clip(r.n, W - 2)}`, sel: i }));
    const count = rows.length, r = rows[Math.min(S.sel, count - 1)];
    L.push(T('d', hr(W)));
    if (r.z) for (const l of banner(r.z, W)) L.push(l);
    for (const l of wrap(r.t, W)) L.push(T('y', l));
    return { lines: L, keys: [BACK(S.from === 'bbs' ? 'go:bbs' : 'go:door')], nav: {}, count };
}
function hall(c) {
    const { G, W } = c, L = [...header(c, 'hall')];
    L.push(T('h', 'HALL OF LEGENDS'));
    L.push(T('d', hr(W)));
    const bonus = Math.round(Math.min(LEGACY.cap, G.legacy * LEGACY.per) * 100);
    L.push(`Legacy ${T('y', String(G.legacy))}: every living hero is ${T('h', '+' + bonus + '%')} stronger.`);
    L.push(T('d', `(each retired hero adds their level; capped at +${LEGACY.cap * 100}%)`));
    L.push('');
    if (!G.hall.length) { L.push(T('d', '  No one has retired yet. A retired hero leaves the')); L.push(T('d', '  roster for good, and blesses everyone who stays.')); }
    for (const h of G.hall) {
        const art = portraitArt(h.cls, h.face).map((l) => T('d', l));
        L.push(...sideBySide(GFX ? art : art.slice(0, 3), [T('y', `${h.name} the ${CLASSES[h.cls].name}`), `Level ${h.lvl}   ${h.kills} kills`, T('d', `Retired after ${fmtDur(h.at)}`)], 10, 2));
        L.push('');
    }
    L.push(T('d', hr(W)));
    L.push(T('h', 'THE RECORD'));
    const s = G.stats;
    L.push(`Fights ${s.fights}   Kills ${s.kills}   Bosses ${s.bosses}`);
    L.push(`Quests ${s.quests}   Items found ${s.items}   Level-ups ${s.levels}`);
    L.push(`Gold earned ${num(s.gold)}   Wipes ${s.wipes}   Session ${fmtDur(G.t)}`);
    return { lines: L, keys: [BACK('go:door')], nav: {}, count: 0 };
}

// ---------------------------------------------------------------- the report from time away, the ending, options
function away(c) {
    const { G, S, W } = c, L = [''];
    const r = S.away;
    L.push(T('y', '*** MAIL: WHILE YOU WERE AWAY ***'));
    L.push(T('d', hr(W)));
    if (!r) { L.push('No mail.'); return { lines: L, keys: [k('Enter', 'Continue', 'go:door', { primary: true })], nav: {}, count: 0 }; }
    L.push(`You were gone ${T('h', fmtDur(r.away))}${r.capped ? T('y', ` (the Door only keeps ${fmtDur(r.cap)})`) : ''}.`);
    L.push('The party kept going without you:');
    L.push('');
    const row = (a, b) => L.push(`  ${padR(a, 18)} ${T('h', String(b))}`);
    row('Fights won', r.kills);
    row('Experience', num(r.xp));
    row('Gold earned', num(r.gold));
    row('Levels gained', r.levels);
    row('Items found', r.items);
    row('Quests done', r.quests);
    if (r.unlock) row('Quest reward', 'Hercules graphics');
    if (r.chapters) row('Chapters cleared', r.chapters);
    if (r.bosses) row('Bosses felled', r.bosses);
    if (r.wipes) row('Times the party fell', r.wipes);
    L.push('');
    if (G.waiting) L.push(T('r', 'Everyone is at the Inn right now. Check the party.'));
    return { lines: L, keys: [k('Enter', 'Continue', 'away:ok', { primary: true })], nav: {}, count: 0 };
}
function ending(c) {
    const { W } = c, L = [''];
    for (const l of logo(W)) L.push(T('y', l));
    for (const l of banner('root', W)) L.push(l);
    L.push('');
    for (const l of ENDING) for (const w of wrap(l, W)) L.push(center(T('h', w), W));
    L.push('');
    L.push(center(T('y', 'THE ASHEN CROWN IS YOURS'), W));
    L.push(center(T('d', 'The board is online. Quests keep coming.'), W));
    return { lines: L, keys: [k('Enter', 'Keep playing', 'go:door', { primary: true })], nav: {}, count: 0 };
}
const THEMES = ['green', 'amber', 'white', 'blue'];
export { THEMES };
function options(c) {
    const { G, S, W } = c, set = S.settings, L = [...(S.loggedIn ? header(c, 'options') : ['', T('h', 'OPTIONS'), T('d', hr(W, '='))])];
    const pct = (v) => `${Math.round(v * 100)}%`;
    const rows = [
        ['Display', !c.hgcOpen ? 'LOCKED' : (set.display === 'hgc' ? 'HERCULES' : 'ASCII') + (set.hgcTried ? '' : '  NEW!')],
        ['Sound effects', pct(set.sfx)], ['Music', pct(set.music)], ['Colour', set.theme.toUpperCase()], ['CRT scanlines', set.crt ? 'ON' : 'off'],
        ['Text size', ['Auto', 'Large', 'Small'][set.size || 0]],
    ];
    if (S.loggedIn && G.phase === 'play') {
        rows.push(['Auto-rest hurt heroes', G.opts.autoRest ? 'ON' : 'off'], ['Auto-equip the party', G.opts.autoEquip ? 'ON' : 'off'], ['Auto-sell loot', G.opts.sellMax < 0 ? 'off' : `up to ${RARITY_NAMES[G.opts.sellMax]}`]);
    }
    rows.push(['Cloud Save', '>>'], ['Delete my character', '!!']);
    rows.forEach(([a, b], i) => L.push({ t: `${i === S.sel ? T('h', '>') : ' '}${padR(a, Math.max(20, W - 22))}${T(i === S.sel ? 'h' : 'y', padL(b, 18))}`, sel: i }));
    L.push('');
    L.push(!c.hgcOpen ? T('y', 'Quest reward: finish any quest to unlock Hercules graphics.') : T('d', set.display === 'hgc' ? 'Hercules graphics: 720x348, one colour, dithered pictures.' : 'ASCII: text only, as the board was first installed.'));
    L.push(T('d', `CRYPTDOOR v${c.version}`));
    L.push(T('d', 'Sound effects: ElevenLabs. The music is played on chip voices.'));
    const keys = [k('-', '-', 'o:dec', { code: '-' }), k('+', '+', 'o:inc', { code: '+' }), k('Enter', 'Change', 'o:go', { primary: true }), BACK('back')];
    return { lines: L, keys, nav: { left: 'o:dec', right: 'o:inc' }, count: rows.length, rowNames: rows.map((r) => r[0]) };
}
function confirm(c) {
    const { S, W } = c, L = [''];
    L.push(T('r', '*** ARE YOU SURE? ***'));
    L.push(T('d', hr(W)));
    for (const l of wrap(S.confirm.msg, W)) L.push(l);
    return { lines: L, keys: [k('Y', 'Yes', 'confirm:yes'), k('N', 'No', 'confirm:no', { primary: true })], nav: {}, count: 0 };
}

export const SCREENS = { dial, boot, login, create, bbs, who, door, party, card, inv, gear, equipto, quests, inn, story, hall, away, ending, options, confirm };
/** The safety net: nothing may be wider than the screen. Plain text wraps; coloured text is clipped. */
export function fitLines(lines, W) {
    const out = [];
    for (const l of lines) {
        const o = typeof l === 'string' ? { t: l } : l;
        if (vlen(o.t) <= W || o.parts) { out.push(l); continue; }
        if (o.t === vis(o.t) && !/^\s{3,}/.test(o.t)) {
            wrap(o.t, W).forEach((x, i) => out.push(i === 0 ? { ...o, t: x } : { ...o, t: x }));
        } else out.push({ ...o, t: clipv(o.t, W) });
    }
    return out;
}
export function renderScreen(name, c) {
    const f = SCREENS[name] || SCREENS.bbs;
    GFX = !!c.gfx; HDR = false;
    const res = f(c);
    res.header = HDR;                 // the first two lines are a title bar and its rule (the Hercules view draws a menu bar)
    res.lines = fitLines(res.lines, c.W);
    return res;
}
void qdef; void availableEpics; void padL;
