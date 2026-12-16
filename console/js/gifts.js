// Gifts: keepsakes your friends send you in Messages. Every character has
// three in its avatar.json (`gifts`, see docs/generic/avatars.md): a badge
// when you become friends, a selfie when you're Pals and a postcard from its
// game's world when you're Buddies. They arrive as a picture in the chat, and
// the Gift Box keeps every one you've been given, to look at or save.
//
// A gift ElevenLabs has painted is a picture in the game's avatar/gifts/
// folder (marked "art": "elevenlabs", dev/make-gifts.py). Until then the
// console draws it here: the badge as an enamel pin with the gift's motif and
// name on a ribbon, the selfie as a polaroid of the character's own portrait,
// the postcard as "Greetings from" the game.

import { View, ListView } from './views.js';
import { ICONS } from './icons.js';
import { esc, clamp, timeAgo } from './util.js';
import { openThread } from './messages.js';

export const KINDS = {
    badge: { label: 'badge', emoji: '🎖️', w: 512, h: 512 },
    selfie: { label: 'selfie', emoji: '📸', w: 512, h: 600 },
    postcard: { label: 'postcard', emoji: '💌', w: 720, h: 480 },
};
const UI = `'Chakra Petch', 'Segoe UI', system-ui, sans-serif`;
const HAND = `'Segoe Print', 'Bradley Hand', 'Comic Sans MS', 'Chalkboard SE', cursive`;
const EMOJI = `'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', sans-serif`;

// ---------------------------------------------------------------- colour

function rgb(hex) {
    const n = parseInt(String(hex || '#7fd4b4').replace('#', ''), 16) || 0x7fd4b4;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
/** A colour moved toward white (t > 0) or black (t < 0). */
function shade(hex, t, a = 1) {
    const c = rgb(hex).map((v) => Math.round(t >= 0 ? v + (255 - v) * t : v * (1 + t)));
    return `rgba(${c[0]},${c[1]},${c[2]},${a})`;
}

// ---------------------------------------------------------------- drawing

function loadImage(src) {
    return new Promise((ok) => {
        const im = new Image();
        im.decoding = 'async';
        im.onload = () => ok(im);
        im.onerror = () => ok(null);
        im.src = src;
    });
}

/** The largest size (down to a floor) at which a line of text fits a width. */
function fit(ctx, text, maxW, size, font, min = 12) {
    let s = size;
    do ctx.font = font.replace('{s}', s);
    while (ctx.measureText(text).width > maxW && --s > min);
    return s;
}

function emoji(ctx, ch, x, y, size, rot = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.font = `${size}px ${EMOJI}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ch || '⭐', 0, size * 0.04);
    ctx.restore();
}

/** A seeded little random, so the same gift always comes out the same. */
function seeded(str) {
    let h = 2166136261;
    for (const c of String(str)) h = Math.imul(h ^ c.codePointAt(0), 16777619);
    return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)) >>> 0) / 4294967296;
}

function drawBadge(ctx, { gift, color }) {
    const W = 512;
    const cx = W / 2;
    const cy = 236;
    // scalloped rosette behind the pin
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.35)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 8;
    ctx.beginPath();
    for (let i = 0; i <= 360; i++) {
        const a = (i / 360) * Math.PI * 2;
        const r = 214 + 9 * Math.cos(a * 22);
        ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    ctx.fillStyle = shade(color, -0.45);
    ctx.fill();
    ctx.restore();
    // gold rim
    const rim = ctx.createLinearGradient(0, cy - 196, 0, cy + 196);
    rim.addColorStop(0, '#fff6c9');
    rim.addColorStop(0.45, '#e2b54a');
    rim.addColorStop(1, '#8c5d14');
    ctx.beginPath();
    ctx.arc(cx, cy, 196, 0, Math.PI * 2);
    ctx.fillStyle = rim;
    ctx.fill();
    // the enamel, in the character's colour
    const en = ctx.createRadialGradient(cx - 50, cy - 70, 20, cx, cy, 176);
    en.addColorStop(0, shade(color, 0.45));
    en.addColorStop(0.6, shade(color, 0));
    en.addColorStop(1, shade(color, -0.35));
    ctx.beginPath();
    ctx.arc(cx, cy, 172, 0, Math.PI * 2);
    ctx.fillStyle = en;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(255,255,255,.35)';
    ctx.beginPath();
    ctx.arc(cx, cy, 156, 0, Math.PI * 2);
    ctx.setLineDash([3, 9]);
    ctx.stroke();
    ctx.setLineDash([]);
    // the motif, and two little stars
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.3)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 5;
    emoji(ctx, gift.motif, cx, cy - 22, 168);
    ctx.restore();
    ctx.fillStyle = '#fff6c9';
    ctx.font = `700 34px ${UI}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('★', cx - 118, cy - 60);
    ctx.fillText('★', cx + 118, cy - 60);
    // gloss
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, 172, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,.16)';
    ctx.beginPath();
    ctx.ellipse(cx - 30, cy - 120, 150, 70, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // the ribbon with the badge's name
    const ry = cy + 118;
    const band = shade(color, -0.55);
    const tail = shade(color, -0.7);
    ctx.fillStyle = tail;
    for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx + s * 190, ry - 20);
        ctx.lineTo(cx + s * 246, ry - 4);
        ctx.lineTo(cx + s * 226, ry + 28);
        ctx.lineTo(cx + s * 246, ry + 60);
        ctx.lineTo(cx + s * 190, ry + 56);
        ctx.fill();
    }
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.35)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 4;
    ctx.beginPath();
    ctx.moveTo(cx - 214, ry - 30);
    ctx.quadraticCurveTo(cx, ry - 52, cx + 214, ry - 30);
    ctx.lineTo(cx + 214, ry + 34);
    ctx.quadraticCurveTo(cx, ry + 12, cx - 214, ry + 34);
    ctx.closePath();
    ctx.fillStyle = band;
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,240,200,.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
    const name = String(gift.name || '').toUpperCase();
    fit(ctx, name, 380, 40, `700 {s}px ${UI}`, 16);
    ctx.fillStyle = '#fff6c9';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name, cx, ry - 6);
}

async function drawSelfie(ctx, { m, id, gift, color, at }) {
    const W = 512;
    const H = 600;
    // the polaroid
    ctx.fillStyle = '#fbf8f0';
    ctx.fillRect(0, 0, W, H);
    const P = { x: 30, y: 30, s: W - 60 };
    const bg = ctx.createLinearGradient(0, P.y, 0, P.y + P.s);
    bg.addColorStop(0, shade(color, 0.35));
    bg.addColorStop(1, shade(color, -0.4));
    ctx.fillStyle = bg;
    ctx.fillRect(P.x, P.y, P.s, P.s);
    const im = await loadImage(m.img(id, false));
    ctx.save();
    ctx.beginPath();
    ctx.rect(P.x, P.y, P.s, P.s);
    ctx.clip();
    if (im) {
        // a selfie is close and a little tilted
        ctx.translate(P.x + P.s / 2, P.y + P.s / 2);
        ctx.rotate(-0.06);
        ctx.imageSmoothingEnabled = !m.pixel(id);
        const z = P.s * 1.12;
        ctx.drawImage(im, -z / 2, -z / 2 + 10, z, z);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
    } else emoji(ctx, m.contact(id).emoji, P.x + P.s / 2, P.y + P.s / 2, 220);
    // flash and a soft vignette
    const fl = ctx.createRadialGradient(P.x + P.s * 0.78, P.y + P.s * 0.18, 4, P.x + P.s * 0.78, P.y + P.s * 0.18, 150);
    fl.addColorStop(0, 'rgba(255,255,255,.55)');
    fl.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = fl;
    ctx.fillRect(P.x, P.y, P.s, P.s);
    const vg = ctx.createRadialGradient(P.x + P.s / 2, P.y + P.s / 2, P.s * 0.35, P.x + P.s / 2, P.y + P.s / 2, P.s * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,.35)');
    ctx.fillStyle = vg;
    ctx.fillRect(P.x, P.y, P.s, P.s);
    // the camera's date stamp
    const d = new Date(at || Date.now());
    const stamp = `'${String(d.getFullYear()).slice(2)} ${d.getMonth() + 1} ${d.getDate()}`;
    ctx.font = `700 24px ui-monospace, Consolas, monospace`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#ff9a3c';
    ctx.shadowColor = 'rgba(255,120,40,.9)';
    ctx.shadowBlur = 6;
    ctx.fillText(stamp, P.x + P.s - 16, P.y + P.s - 16);
    ctx.restore();
    // a sticker on the corner
    ctx.save();
    ctx.beginPath();
    ctx.arc(P.x + 58, P.y + P.s - 56, 42, 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.shadowColor = 'rgba(0,0,0,.3)';
    ctx.shadowBlur = 8;
    ctx.fill();
    ctx.restore();
    emoji(ctx, gift.motif, P.x + 58, P.y + P.s - 56, 54, -0.2);
    // tape
    ctx.save();
    ctx.translate(W / 2, 14);
    ctx.rotate(-0.04);
    ctx.fillStyle = 'rgba(255,245,200,.7)';
    ctx.fillRect(-60, -16, 120, 34);
    ctx.restore();
    // the caption, written on
    ctx.fillStyle = '#2b2d42';
    ctx.textAlign = 'center';
    fit(ctx, gift.name || '', W - 70, 36, `700 {s}px ${HAND}`, 18);
    ctx.fillText(gift.name || '', W / 2, P.y + P.s + 54);
    ctx.font = `400 20px ${HAND}`;
    ctx.fillStyle = shade(color, -0.45);
    ctx.fillText(`♥ ${m.contact(id).name}`, W / 2, P.y + P.s + 88);
}

async function drawPostcard(ctx, { m, id, gift, color }) {
    const W = 720;
    const H = 480;
    const r = seeded(`${id}/${gift.id}`);
    const c = m.contact(id);
    ctx.fillStyle = '#fbf8f0';
    ctx.fillRect(0, 0, W, H);
    const P = { x: 16, y: 16, w: W - 32, h: H - 32 };
    ctx.save();
    ctx.beginPath();
    ctx.rect(P.x, P.y, P.w, P.h);
    ctx.clip();
    // sky, sun, and hills in the character's colour
    const sky = ctx.createLinearGradient(0, P.y, 0, P.y + P.h);
    sky.addColorStop(0, shade(color, 0.55));
    sky.addColorStop(0.62, shade(color, 0.15));
    sky.addColorStop(1, shade(color, -0.3));
    ctx.fillStyle = sky;
    ctx.fillRect(P.x, P.y, P.w, P.h);
    const sx = P.x + P.w * (0.18 + r() * 0.2);
    const sun = ctx.createRadialGradient(sx, 150, 10, sx, 150, 120);
    sun.addColorStop(0, 'rgba(255,250,225,.95)');
    sun.addColorStop(0.35, 'rgba(255,240,190,.55)');
    sun.addColorStop(1, 'rgba(255,240,190,0)');
    ctx.fillStyle = sun;
    ctx.fillRect(P.x, P.y, P.w, P.h);
    for (let i = 0; i < 3; i++) {
        const base = P.y + P.h * (0.6 + i * 0.13);
        const amp = 26 - i * 6;
        const f = 0.006 + r() * 0.006;
        const ph = r() * 6;
        ctx.beginPath();
        ctx.moveTo(P.x, P.y + P.h);
        for (let x = P.x; x <= P.x + P.w; x += 8) ctx.lineTo(x, base + Math.sin(x * f + ph) * amp + Math.sin(x * f * 2.7 + ph) * amp * 0.3);
        ctx.lineTo(P.x + P.w, P.y + P.h);
        ctx.fillStyle = shade(color, -0.2 - i * 0.18, 0.9);
        ctx.fill();
    }
    // the landmark: the gift's motif, big, standing on the hills
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.35)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 8;
    emoji(ctx, gift.motif, P.x + P.w * 0.7, P.y + P.h * 0.55, 190);
    ctx.restore();
    for (let i = 0; i < 4; i++) emoji(ctx, gift.motif, P.x + P.w * (0.05 + r() * 0.5), P.y + P.h * (0.72 + r() * 0.18), 30 + r() * 16, r() - 0.5);
    ctx.restore();
    // "Greetings from" the game, in fat letters
    const where = c.g ? c.g.title : 'the Garden of Games';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.font = `700 34px ${HAND}`;
    ctx.fillStyle = '#fff';
    ctx.shadowColor = 'rgba(0,0,0,.45)';
    ctx.shadowBlur = 6;
    ctx.fillText('Greetings from', P.x + 30, P.y + 62);
    ctx.shadowBlur = 0;
    const s = fit(ctx, where.toUpperCase(), P.w * 0.56, 76, `800 {s}px ${UI}`, 24);
    const ty = P.y + 70 + s;
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(6, s / 7);
    ctx.strokeStyle = shade(color, -0.65);
    ctx.strokeText(where.toUpperCase(), P.x + 30, ty);
    const fillG = ctx.createLinearGradient(0, ty - s, 0, ty);
    fillG.addColorStop(0, '#fffbe6');
    fillG.addColorStop(1, '#ffd36e');
    ctx.fillStyle = fillG;
    ctx.fillText(where.toUpperCase(), P.x + 30, ty);
    // the stamp: the character's little portrait, with perforations
    const st = { x: P.x + P.w - 124, y: P.y + 20, w: 100, h: 118 };
    ctx.fillStyle = '#fff';
    ctx.shadowColor = 'rgba(0,0,0,.3)';
    ctx.shadowBlur = 6;
    ctx.fillRect(st.x, st.y, st.w, st.h);
    ctx.shadowBlur = 0;
    ctx.fillStyle = sky;
    for (let x = st.x + 6; x < st.x + st.w; x += 12) for (const y of [st.y, st.y + st.h]) ctx.beginPath(), ctx.arc(x, y, 4, 0, Math.PI * 2), ctx.fill();
    const face = await loadImage(m.img(id, false));
    if (face) {
        ctx.imageSmoothingEnabled = !m.pixel(id);
        ctx.drawImage(face, st.x + 9, st.y + 9, st.w - 18, st.w - 18);
        ctx.imageSmoothingEnabled = true;
    } else emoji(ctx, c.emoji, st.x + st.w / 2, st.y + st.w / 2, 56);
    ctx.fillStyle = shade(color, -0.5);
    ctx.font = `700 12px ${UI}`;
    ctx.textAlign = 'center';
    ctx.fillText('POCKET GARDEN', st.x + st.w / 2, st.y + st.h - 8);
    // the postmark over its corner
    ctx.strokeStyle = 'rgba(40,40,60,.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(st.x - 6, st.y + st.h - 6, 34, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        for (let x = 0; x <= 96; x += 6) ctx.lineTo(st.x - 104 + x, st.y + st.h - 26 + i * 12 + Math.sin(x / 9) * 3);
        ctx.stroke();
    }
}

const DRAW = { badge: drawBadge, selfie: drawSelfie, postcard: drawPostcard };
const drawn = new Map();

/** The console's own drawing of a gift, as an object URL (made once per gift). */
function drawGift(m, id, gift, at) {
    const key = `${id}|${gift.id}|${m.fresh.get(id) || ''}|${at || ''}`;
    if (drawn.has(key)) return drawn.get(key);
    const kind = KINDS[gift.kind] || KINDS.badge;
    const p = (async () => {
        await document.fonts?.ready;
        const cv = document.createElement('canvas');
        cv.width = kind.w;
        cv.height = kind.h;
        const ctx = cv.getContext('2d');
        await (DRAW[gift.kind] || drawBadge)(ctx, { m, id, gift, color: m.contact(id).color, at });
        const blob = await new Promise((ok) => cv.toBlob(ok, 'image/png'));
        return blob ? URL.createObjectURL(blob) : cv.toDataURL('image/png');
    })().catch(() => '');
    drawn.set(key, p);
    return p;
}

/** A gift's painted picture, if ElevenLabs has painted it. */
function paintedURL(m, id, gift) {
    const v = m.fresh.get(id);
    return gift.art ? `${m.dir(id)}gifts/${encodeURIComponent(gift.id)}.webp${v ? `?v=${v}` : ''}` : '';
}

/** A gift's picture: its painting, or the console's drawing of it. */
export function giftURL(m, id, gift, at) {
    return Promise.resolve(paintedURL(m, id, gift) || drawGift(m, id, gift, at));
}

/** An <img> for a gift, filled in by hydrate() once it's drawn. */
export function giftImgHTML(id, gift, cls = '') {
    return `<img class="gift-img k-${esc(gift.kind)} ${cls}" data-gift="${esc(id)}|${esc(gift.id)}" alt="${esc(gift.name)}" decoding="async">`;
}

/** Give every gift picture under an element its picture (a missing painting falls back to the drawing). */
export function hydrate(root, m) {
    for (const img of root.querySelectorAll('img[data-gift]:not([src])')) {
        const [id, gid] = img.dataset.gift.split('|');
        const gift = m.giftsOf(id).find((g) => g.id === gid);
        if (!gift) continue;
        const at = m.gotGift(id, gid);
        img.onerror = () => {
            img.onerror = null;
            drawGift(m, id, gift, at).then((u) => u && (img.src = u));
        };
        giftURL(m, id, gift, at).then((u) => u && (img.src = u));
    }
}

const slug = (s) =>
    String(s)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'gift';

/** Save a gift's picture to the device. */
async function download(m, id, gift) {
    const at = m.gotGift(id, gift.id);
    let url = paintedURL(m, id, gift);
    if (url && !(await fetch(url, { method: 'HEAD' }).then((r) => r.ok).catch(() => false))) url = '';
    url ||= await drawGift(m, id, gift, at);
    if (!url) return false;
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug(m.contact(id).name)}-${slug(gift.name)}.${url.includes('.webp') ? 'webp' : 'png'}`;
    document.body.append(a);
    a.click();
    a.remove();
    return true;
}

// ================================================================ screens

/** Every gift you've been given (or one friend's), newest first. */
export class GiftBoxView extends ListView {
    constructor(app, { m, id = null }) {
        super(app, { title: id ? 'Gifts' : 'Gift Box', preview: 'hero', cls: 'v-msgs' });
        this.m = m;
        this.only = id;
        this.getItems = () => this.list();
        this.empty = `<div class="empty-art">${ICONS.gift}</div><p><b>No gifts yet.</b></p><p>Make a friend in Messages and they'll send you a badge.</p>`;
    }
    list() {
        const m = this.m;
        const items = m.receivedGifts(this.only).map(({ id, gift, t }) => {
            const c = m.contact(id);
            const k = KINDS[gift.kind] || KINDS.badge;
            return {
                id,
                gid: gift.id,
                label: gift.name,
                say: `${gift.name}, a ${k.label} from ${c.name}`,
                icon: `<i class="gift-thumb">${giftImgHTML(id, gift)}</i>`,
                subHTML: esc(`${k.emoji} A ${k.label} from ${c.name}${c.g ? ` · ${c.g.title}` : ''}`),
                meta: timeAgo(t),
                accent: c.color,
                hero: { glyph: giftImgHTML(id, gift, 'big'), caption: `${c.name} · ${k.label}` },
                action: () => this.app.push(new GiftView(this.app, { m, id, gift })),
            };
        });
        const left = m.lockedGifts(this.only);
        if (left > 0)
            items.push({
                label: `${left} more to unlock`,
                icon: ICONS.gift,
                chev: false,
                subHTML: this.only ? 'Grow your friendship to unlock them' : 'Your friends send one as you grow closer',
                hero: { glyph: ICONS.gift, caption: 'A badge when you meet, a selfie as Pals, a postcard as Buddies' },
                action: () => this.app.toast('💖 Chat and play together to unlock more gifts'),
            });
        return items;
    }
    renderRows() {
        super.renderRows();
        hydrate(this.listEl, this.m);
    }
    renderPreview() {
        super.renderPreview();
        if (this.pvEl) hydrate(this.pvEl, this.m);
    }
    build() {
        super.build();
        const ids = this.only ? [this.only] : this.m.friendIds();
        this.m.loadAll(ids).then(() => this.app.top === this && this.refresh());
    }
}

/** One gift, big: what it is, who sent it and when, and a way to save it. */
export class GiftView extends View {
    constructor(app, { m, id, gift }) {
        super(app, 'Gift');
        Object.assign(this, { m, id, gift });
        this.act = 0;
    }
    get type() {
        return 'gift';
    }
    statusTitle() {
        return this.gift.name;
    }
    currentGame() {
        return this.m.contact(this.id).g;
    }
    actions() {
        const c = this.m.contact(this.id);
        return [
            { id: 'save', icon: ICONS.install, label: 'Save the picture' },
            { id: 'msg', icon: ICONS.chat, label: `Thank ${c.name}` },
            { id: 'box', icon: ICONS.gift, label: `All gifts from ${c.name}` },
        ];
    }
    build() {
        const { m, id, gift } = this;
        const c = m.contact(id);
        const k = KINDS[gift.kind] || KINDS.badge;
        const t = m.gotGift(id, gift.id);
        this.el.style.setProperty('--accent', c.color);
        this.el.innerHTML = `
            <div class="gf-scroll">
                <figure class="gf-pic k-${esc(gift.kind)}">${giftImgHTML(id, gift)}</figure>
                <h2 class="gf-name">${esc(gift.name)}</h2>
                <p class="gf-from">${k.emoji} A ${esc(k.label)} from ${esc(c.name)}${c.g ? ` · ${esc(c.g.title)}` : ''}</p>
                ${gift.note ? `<p class="gf-note">“${esc(m.fillFor(id, gift.note) || gift.note)}”</p>` : ''}
                <div class="d-actions" role="listbox" aria-label="Actions">${this.actions()
                    .map((a, i) => `<button type="button" class="row menu act" data-act="${a.id}" role="option" id="g${this.id}-${i}" tabindex="-1"><span class="r-icon">${a.icon}</span><span class="r-body"><span class="r-label"><span class="r-text">${esc(a.label)}</span></span></span></button>`)
                    .join('')}</div>
                ${t ? `<p class="pf-since">Received ${esc(new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }))}</p>` : ''}
            </div>`;
        hydrate(this.el, m);
        this.sel(0);
        this.el.addEventListener('click', (e) => {
            const a = e.target.closest('[data-act]');
            if (!a) return;
            this.sel([...this.el.querySelectorAll('.act')].indexOf(a));
            this.app.feedback();
            this.run(a.dataset.act);
        });
    }
    sel(i) {
        const acts = [...this.el.querySelectorAll('.act')];
        this.act = clamp(i, 0, acts.length - 1);
        acts.forEach((a, k) => a.classList.toggle('sel', k === this.act));
    }
    async run(act) {
        const { m, id, gift } = this;
        if (act === 'save') this.app.toast((await download(m, id, gift)) ? `⬇ Saved ${gift.name}` : 'Could not save the picture');
        else if (act === 'msg') openThread(this.app, m, id);
        else if (act === 'box') this.app.push(new GiftBoxView(this.app, { m, id }));
    }
    onTick(d) {
        const n = this.el.querySelectorAll('.act').length;
        const i = clamp(this.act + d, 0, n - 1);
        if (i === this.act) {
            this.app.bump(this.el.querySelector('.d-actions'), d);
            return false;
        }
        this.sel(i);
        this.app.say(this.el.querySelectorAll('.act')[i].textContent.trim());
        return true;
    }
    onSelect() {
        this.run(this.el.querySelectorAll('.act')[this.act]?.dataset.act);
    }
    shown() {
        const g = this.currentGame();
        if (g) this.app.focusGame(g);
    }
}
