// The scene runner. Pure: it walks a scene script, applies its effects to G, keeps the stage (backdrop, CG, music,
// who is standing where) in G.stage, and stops at each line or choice for the UI to show. Adapted from game-140.
//
// Script format (see data/story.js):
//   "who[.expr]: text"   a line. who: n = narration, you = the apprentice, or a CAST id. expr: neutral, happy, sad,
//                        blush, angry, smug. A "*" after the speaker ("cinder.happy*: ...") marks a recorded line.
//   "@bg id"  "@cg id"  "@cg" (clear)  "@music id"  "@sfx id"  "@show id[.expr] [l|c|r]"  "@hide id|all"
//   "@fx aff.cinder+2 flag:x romance:cinder"   "@label x"  "@goto x"  "@if <cond> goto x"  "@end"
//   { choice: [{ t: "text", fx: "...", go: "label", if: "<cond>" }] }
// Conditions: "aff.cinder>=4 & flag:x & !flag:y & romance:cinder & freed:vesper & all50 & romances>=2".
// {name} is the apprentice's name.

const POS = ['l', 'r', 'c'];
export const DIRECTIVES = new Set(['bg', 'cg', 'music', 'sfx', 'show', 'hide', 'fx', 'label', 'goto', 'if', 'end']);

export function parseLine(s) {
    if (typeof s !== 'string') return { kind: 'choice', opts: s.choice };
    if (s[0] === '@') {
        const sp = s.indexOf(' ');
        return { kind: 'dir', cmd: sp < 0 ? s.slice(1) : s.slice(1, sp), arg: sp < 0 ? '' : s.slice(sp + 1).trim() };
    }
    const c = s.indexOf(': ');
    let head = s.slice(0, c);
    const voiced = head.endsWith('*');
    if (voiced) head = head.slice(0, -1);
    const [who, expr] = head.split('.');
    return { kind: 'say', who, expr: expr || 'neutral', text: s.slice(c + 2), voiced };
}

export function newStage() { return { bg: null, cg: null, music: null, actors: [], tick: 0 }; }

// ------------------------------------------------------------------ effects and conditions

export function applyFx(G, s) {
    for (const tok of s.split(/\s+/).filter(Boolean)) {
        let m;
        if ((m = tok.match(/^aff\.(\w+)([+-]\d+)$/))) {
            G.aff[m[1]] = Math.max(0, (G.aff[m[1]] || 0) + +m[2]);
            G.events.push({ type: 'aff', who: m[1], d: +m[2] });
        } else if ((m = tok.match(/^romance:(\w+)$/))) {
            if (!G.romance.includes(m[1])) G.romance.push(m[1]);
            G.events.push({ type: 'romance', who: m[1] });
        } else if ((m = tok.match(/^(!?)flag:(\w+)$/))) {
            if (m[1]) G.flags = G.flags.filter((f) => f !== m[2]);
            else if (!G.flags.includes(m[2])) G.flags.push(m[2]);
        } else throw new Error(`bad fx ${tok}`);
    }
}

export function evalCond(G, s) {
    return s.split('&').map((x) => x.trim()).every((t) => {
        const neg = t[0] === '!';
        const r = term(G, neg ? t.slice(1) : t);
        return neg ? !r : r;
    });
}

function term(G, t) {
    let m;
    if ((m = t.match(/^aff\.(\w+)(>=|<=|>|<|==)(\d+)$/))) return cmp(G.aff[m[1]] || 0, m[2], +m[3]);
    if ((m = t.match(/^romances(>=|<=|>|<|==)(\d+)$/))) return cmp(G.romance.length, m[1], +m[2]);
    if ((m = t.match(/^flag:(\w+)$/))) return G.flags.includes(m[1]);
    if ((m = t.match(/^romance:(\w+)$/))) return G.romance.includes(m[1]);
    if ((m = t.match(/^freed:(\w+)$/))) return G.freed.includes(m[1]);
    if (t === 'all50') return G.solved.length >= 50;
    throw new Error(`bad condition ${t}`);
}

const cmp = (a, op, b) => (op === '>=' ? a >= b : op === '<=' ? a <= b : op === '>' ? a > b : op === '<' ? a < b : a === b);

// ------------------------------------------------------------------ running

export function beginScene(G, id, lines) {
    const st = G.stage || newStage();
    st.actors = [];
    st.cg = null;
    G.stage = st;
    G.scene = { id, pc: 0, cur: null };
    G.events.push({ type: 'sceneStart', id });
    return runTo(G, lines);
}

export function runTo(G, lines) {
    const S = G.scene;
    let guard = 0;
    while (S.pc < lines.length) {
        if (++guard > 5000) throw new Error(`scene ${S.id} loops`);
        const L = parseLine(lines[S.pc]);
        if (L.kind === 'say') {
            stageSpeaker(G.stage, L.who, L.expr);
            S.cur = { who: L.who, expr: L.expr, text: L.text, voiced: L.voiced, pc: S.pc };
            return true;
        }
        if (L.kind === 'choice') {
            const opts = L.opts.map((o, i) => ({ t: o.t, i, if: o.if })).filter((o) => !o.if || evalCond(G, o.if));
            S.cur = { choice: opts.map(({ t, i }) => ({ t, i })), pc: S.pc };
            return true;
        }
        S.pc++;
        if (directive(G, L, lines) === 'end') { S.pc = lines.length; break; }
    }
    S.cur = null;
    return false;
}

function directive(G, L, lines) {
    const S = G.scene, st = G.stage, a = L.arg;
    switch (L.cmd) {
        case 'bg': st.bg = a; st.cg = null; G.events.push({ type: 'bg', id: a }); break;
        case 'cg':
            st.cg = a || null;
            if (a && !G.seenCg.includes(a)) G.seenCg.push(a);
            break;
        case 'music': st.music = a; G.events.push({ type: 'music', id: a }); break;
        case 'sfx': G.events.push({ type: 'sfx', id: a }); break;
        case 'show': {
            const [idx, pos] = a.split(' ');
            const [id, expr] = idx.split('.');
            place(st, id, expr || 'neutral', pos);
            break;
        }
        case 'hide': st.actors = a === 'all' ? [] : st.actors.filter((x) => x.id !== a); break;
        case 'fx': applyFx(G, a); break;
        case 'label': break;
        case 'goto': jump(S, lines, a); break;
        case 'if': {
            const m = a.match(/^(.*)\s+goto\s+(\S+)$/);
            if (!m) throw new Error(`bad @if in ${S.id}: ${a}`);
            if (evalCond(G, m[1].trim())) jump(S, lines, m[2]);
            break;
        }
        case 'end': return 'end';
        default: throw new Error(`unknown directive @${L.cmd} in ${S.id}`);
    }
    return null;
}

function jump(S, lines, label) {
    const i = lines.indexOf('@label ' + label);
    if (i < 0) throw new Error(`no label ${label} in ${S.id}`);
    S.pc = i + 1;
}

function place(st, id, expr, pos) {
    const have = st.actors.find((x) => x.id === id);
    if (have) { have.expr = expr; if (pos && pos !== have.pos) { st.actors = st.actors.filter((x) => x === have || x.pos !== pos); have.pos = pos; } return; }
    if (!pos) {
        const used = new Set(st.actors.map((x) => x.pos));
        pos = st.actors.length === 0 ? 'c' : POS.find((p) => !used.has(p));
        if (!pos) {
            const victim = [...st.actors].sort((a, b) => a.t - b.t)[0];
            st.actors = st.actors.filter((x) => x !== victim);
            pos = victim.pos;
        }
    }
    st.actors = st.actors.filter((x) => x.pos !== pos);
    st.actors.push({ id, expr, pos, t: st.tick || 0 });
}

function stageSpeaker(st, who, expr) {
    if (who === 'n' || who === 'you') return;
    st.tick = (st.tick || 0) + 1;
    const have = st.actors.find((x) => x.id === who);
    if (have) { have.expr = expr; have.t = st.tick; return; }
    place(st, who, expr);
    st.actors.find((x) => x.id === who).t = st.tick;
}

export function advance(G, lines) {
    const S = G.scene;
    if (!S || !S.cur || S.cur.choice) return null;
    S.pc++;
    return runTo(G, lines);
}

export function choose(G, lines, i) {
    const S = G.scene;
    if (!S?.cur?.choice || !S.cur.choice.some((x) => x.i === i)) return null;
    const o = parseLine(lines[S.pc]).opts[i];
    G.events.push({ type: 'choose', scene: S.id, i });
    if (o.fx) applyFx(G, o.fx);
    S.pc++;
    if (o.go) jump(S, lines, o.go);
    return runTo(G, lines);
}

/** Labels exist, directives are known, speakers are cast. For the tests. */
export function lintScript(lines, castIds) {
    const errs = [];
    const labels = new Set(lines.filter((l) => typeof l === 'string' && l.startsWith('@label ')).map((l) => l.slice(7)));
    for (const raw of lines) {
        const L = parseLine(raw);
        if (L.kind === 'dir') {
            if (!DIRECTIVES.has(L.cmd)) errs.push(`unknown @${L.cmd}`);
            if (L.cmd === 'goto' && !labels.has(L.arg)) errs.push(`goto ${L.arg} has no label`);
            if (L.cmd === 'if') { const m = L.arg.match(/goto\s+(\S+)$/); if (!m || !labels.has(m[1])) errs.push(`if ${L.arg}: no label`); }
            if (L.cmd === 'show' && !castIds.has(L.arg.split(' ')[0].split('.')[0])) errs.push(`show unknown ${L.arg}`);
        } else if (L.kind === 'say') {
            if (L.who !== 'n' && L.who !== 'you' && !castIds.has(L.who)) errs.push(`unknown speaker ${L.who}`);
            if (!L.text) errs.push(`empty line for ${L.who}`);
        } else {
            for (const o of L.opts) if (o.go && !labels.has(o.go)) errs.push(`choice go ${o.go} has no label`);
        }
    }
    return errs;
}
