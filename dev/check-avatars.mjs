#!/usr/bin/env node
/**
 * check-avatars.mjs — every game (and the Garden) has a Messages character.
 *
 * For each game in js/gamedata.js, and for garden/, checks avatar/avatar.json
 * (see docs/generic/avatars.md): the fields the Pocket Garden's Messages app
 * reads are there and the right shape, every {placeholder} is one the console
 * knows, the update line names {version}, and each save key really appears in
 * the game's own code (a key that doesn't is a character that can never read
 * your save). Then that avatar.webp (256) and avatar-tiny.webp (64) exist, and
 * how many are still the icon stand-in rather than a fal painting. And each
 * game's Lounge sprite: avatar/sprite.png is a 96×200 sheet (5 facings by 3
 * walk frames, dev/make-sprites.py), avatar.json says so, and the character is
 * in console/lounge-cast.json. And its gifts (a badge, a selfie and a postcard,
 * console/js/gifts.js): each has a kind, a name, a motif, a note and a prompt
 * to paint it, and one marked painted has its avatar/gifts/ picture.
 *
 *   node dev/check-avatars.mjs            # exits 1 on any error
 *   ONLY=game-001,garden node dev/check-avatars.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const games = (await import('../js/gamedata.js')).default;
const only = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;

const KNOWN = new Set(['you', 'game', 'name', 'df', 'version', 'count', 'days', 'ago', 'level', 'gold', 'best', 'score', 'wave', 'day', 'floor', 'stage', 'stars', 'gems', 'wins', 'solved', 'rescued', 'words', 'age']);
const STRINGS = ['name', 'role', 'emoji', 'color', 'bio', 'request', 'about', 'how', 'update'];
const LISTS = { hello: 1, tips: 2, chat: 3, nudge: 1, idle: 1, bye: 1 };

let errors = 0;
let warnings = 0;
let painted = 0;
let sprites = 0;
let giftCount = 0;
let giftsPainted = 0;
const cast = JSON.parse(fs.readFileSync(path.join(ROOT, 'console/lounge-cast.json'), 'utf8'));
/** A PNG's width and height, from its header. */
function pngSize(file) {
    const b = fs.readFileSync(file);
    return b.toString('ascii', 1, 4) === 'PNG' ? [b.readUInt32BE(16), b.readUInt32BE(20)] : null;
}
let checked = 0;
const err = (id, msg) => (errors++, console.log(`  ✗ ${id}: ${msg}`));
const warn = (id, msg) => (warnings++, console.log(`  ! ${id}: ${msg}`));

/** Every .js and .html file of a game (not dev/ or node_modules), as one string. */
function source(dir) {
    let out = '';
    const walk = (d) => {
        for (const f of fs.readdirSync(d, { withFileTypes: true })) {
            if (['dev', 'node_modules', 'avatar', 'icons', 'audio', 'art'].includes(f.name)) continue;
            const p = path.join(d, f.name);
            if (f.isDirectory()) walk(p);
            else if (/\.(js|html)$/.test(f.name)) {
                // a single-file game (game-180) embeds its media as data: URLs: read it without them
                const big = fs.statSync(p).size >= 4e6;
                if (big && !f.name.endsWith('.html')) continue;
                const text = fs.readFileSync(p, 'utf8');
                out += big ? text.replace(/data:[\w.+-]+\/[\w.+-]+;base64,[A-Za-z0-9+/=]+/g, '') : text;
            }
        }
    };
    walk(dir);
    return out;
}

function lines(a) {
    const out = [];
    for (const k of [...Object.keys(LISTS), 'progress']) for (const x of a[k] || []) out.push([k, x]);
    for (const k of STRINGS) if (typeof a[k] === 'string') out.push([k, a[k]]);
    for (const q of a.questions || []) {
        out.push(['questions', q.q]);
        for (const o of q.a || []) out.push(['questions', o[1]]);
    }
    for (const v of Object.values(a.updates || {})) out.push(['updates', v]);
    for (const g of a.gifts || []) if (typeof g?.note === 'string') out.push(['gifts', g.note]);
    return out;
}

const GIFT_KINDS = ['badge', 'selfie', 'postcard'];
/** The gifts a character sends (console/js/gifts.js): a badge, a selfie and a postcard, each with a prompt to paint it. */
function checkGifts(id, dir, a) {
    const gifts = a.gifts;
    if (!Array.isArray(gifts) || !gifts.length) return err(id, 'no "gifts": every character sends a badge, a selfie and a postcard (docs/generic/avatars.md)');
    const ids = new Set();
    for (const g of gifts) {
        const at = `gift "${g?.id}"`;
        if (!g?.id || ids.has(g.id)) err(id, `${at}: needs a unique id`);
        ids.add(g?.id);
        if (!GIFT_KINDS.includes(g?.kind)) err(id, `${at}: kind "${g?.kind}" is not one of ${GIFT_KINDS.join(', ')}`);
        if (typeof g?.name !== 'string' || !g.name.trim()) err(id, `${at}: missing "name"`);
        else if (g.name.length > 28) warn(id, `${at}: a long name (${g.name.length} chars) for its ribbon`);
        if (/[[\]]/.test(g?.name || '')) err(id, `${at}: no square brackets in the name`);
        if (typeof g?.motif !== 'string' || !g.motif.trim() || g.motif.length > 8) err(id, `${at}: "motif" should be one emoji`);
        if (typeof g?.note !== 'string' || !g.note.trim()) err(id, `${at}: missing "note" (what they say when they send it)`);
        if (typeof g?.paint !== 'string' || g.paint.split(/\s+/).length < 6) err(id, `${at}: "paint" should describe the picture (the ElevenLabs prompt)`);
        if (g?.art) {
            const p = path.join(dir, 'avatar', 'gifts', `${g.id}.webp`);
            if (!fs.existsSync(p)) err(id, `${at} is marked "art": "${g.art}" but avatar/gifts/${g.id}.webp is missing (python3 dev/make-gifts.py)`);
            else giftsPainted++;
        }
    }
    for (const k of GIFT_KINDS) if (!gifts.some((g) => g?.kind === k)) warn(id, `no ${k} among its gifts`);
    giftCount += gifts.length;
}

const targets = [...games.map((g) => ({ id: g.id, dir: path.join(ROOT, g.folder) })), { id: 'garden', dir: path.join(ROOT, 'garden') }];
for (const { id, dir } of targets) {
    if (only && !only.has(id)) continue;
    checked++;
    const f = path.join(dir, 'avatar', 'avatar.json');
    if (!fs.existsSync(f)) {
        err(id, 'no avatar/avatar.json');
        continue;
    }
    let a;
    try {
        a = JSON.parse(fs.readFileSync(f, 'utf8'));
    } catch (e) {
        err(id, `avatar.json is not JSON (${e.message})`);
        continue;
    }
    if (a.id !== id) err(id, `id is "${a.id}"`);
    for (const k of STRINGS) if (typeof a[k] !== 'string' || !a[k].trim()) err(id, `missing "${k}"`);
    if (a.color && !/^#[0-9a-f]{6}$/i.test(a.color)) err(id, `color "${a.color}" is not #rrggbb`);
    if (!a.portrait?.subject || !a.portrait?.background) err(id, 'missing portrait.subject / portrait.background (the fal prompt)');
    for (const [k, min] of Object.entries(LISTS)) if (!Array.isArray(a[k]) || a[k].length < min) err(id, `"${k}" needs at least ${min} line${min > 1 ? 's' : ''}`);
    for (const q of a.questions || []) {
        if (!q.q || !Array.isArray(q.a) || q.a.length < 2 || q.a.some((o) => !Array.isArray(o) || o.length !== 2)) err(id, `question "${q.q}" needs 2+ answers as [label, reply]`);
    }
    if (id !== 'garden' && a.update && !a.update.includes('{version}')) err(id, 'the update line should name {version}');
    checkGifts(id, dir, a);
    for (const [k, x] of lines(a)) {
        for (const m of x.matchAll(/\{([a-z]+)(\+\d+|\^)?\}/gi)) if (!KNOWN.has(m[1]) && !(a.save?.stats && m[1] in a.save.stats)) err(id, `${k}: unknown placeholder {${m[1]}} in "${x.slice(0, 50)}…"`);
        if (x.length > 260) warn(id, `${k}: a long line (${x.length} chars) for a chat bubble`);
    }
    if (id !== 'garden') {
        const keys = a.save?.keys || [];
        const src = source(dir);
        // "none": the game stores only preferences, nothing a character could talk about (game-011's music switch)
        if (!keys.length && !a.save?.none && /localStorage/.test(src)) warn(id, 'the game saves, but avatar.json lists no save keys: its character can not talk about your progress');
        if (keys.length) {
            for (const k of keys) {
                const bare = k.replace(/\*$/, '');
                if (!src.includes(bare)) err(id, `save key "${k}" does not appear in the game's code`);
            }
        }
        if (a.progress?.length && !keys.length) warn(id, 'progress lines but no save keys to fill them');
    }
    for (const pic of ['avatar.webp', 'avatar-tiny.webp']) {
        const p = path.join(dir, 'avatar', pic);
        if (!fs.existsSync(p) || fs.statSync(p).size < 200) err(id, `missing avatar/${pic} (python3 dev/make-avatars.py)`);
    }
    if (a.art === 'fal') painted++;
    if (id !== 'garden') {
        const sp = path.join(dir, 'avatar', 'sprite.png');
        if (!fs.existsSync(sp)) err(id, 'missing avatar/sprite.png, its Lounge sprite (python3 dev/make-sprites.py)');
        else {
            const wh = pngSize(sp);
            if (!wh || wh[0] !== 96 || wh[1] !== 200) err(id, `avatar/sprite.png is ${wh ? wh.join('×') : 'not a PNG'}, not 96×200`);
            else sprites++;
            if (a.sprite?.w !== 32 || a.sprite?.h !== 40 || a.sprite?.frames !== 3) err(id, 'avatar.json has no "sprite" entry (dev/make-sprites.py writes it)');
            if (!cast[id]) err(id, 'not in console/lounge-cast.json (python3 dev/make-sprites.py --cast)');
        }
    }
}

console.log(`\n${checked} characters checked: ${errors} error${errors === 1 ? '' : 's'}, ${warnings} warning${warnings === 1 ? '' : 's'}; ${painted} painted with fal, ${checked - painted} still on their icon (python3 dev/make-avatars.py --pending); ${sprites} Lounge sprites; ${giftCount} gifts, ${giftsPainted} painted with ElevenLabs (python3 dev/make-gifts.py --pending).`);
process.exitCode = errors ? 1 : 0;
