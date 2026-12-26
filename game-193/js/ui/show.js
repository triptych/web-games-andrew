// The big moments: the opening cinematic, the endings, the wedding.
import { $, esc, txt, por, ic, openSheet, closeSheet } from './core.js';
import { CINE, ENDINGS, EPILOGUE } from '../sim/data/story.js';
import { COMPANIONS } from '../sim/data/companions.js';
import { FOES } from '../sim/data/foes.js';

/**
 * Nine shots: fal animations of the game's own paintings (art/cine/N.webm or .mp4), told by the old puppeteer. If a video
 * can't play (or motion is reduced) the painting itself is shown with a slow camera move. Shots change with a wash of ink.
 */
export class Cinematic {
    constructor(app) { this.app = app; this.on = false; }
    start(done) {
        const el = $('#cine'), au = this.app.audio; el.hidden = false; this.on = true; this.done = done; this.i = -1;
        el.innerHTML = '<canvas aria-label="Opening cinematic"></canvas><div class="cap" aria-live="polite"></div><button class="btn skip" data-ui="cineskip">Skip</button>';
        this.c = $('canvas', el).getContext('2d'); $('.skip', el).focus({ preventScroll: true });
        this.calm = this.app.set.calm || matchMedia('(prefers-reduced-motion: reduce)').matches;
        const v = document.createElement('video'), ext = v.canPlayType('video/webm; codecs="vp9"') ? 'webm' : v.canPlayType('video/mp4; codecs="avc1.42E01E"') ? 'mp4' : null;
        this.shots = CINE.map((s) => { const im = new Image(); im.src = `art/${s.img}.webp`; let vid = null; if (ext && !this.calm) { vid = document.createElement('video'); vid.muted = true; vid.playsInline = true; vid.preload = 'auto'; vid.src = `art/${s.img}.${ext}`; vid.addEventListener('error', () => { vid.bad = true; }); } au.ctx && au.load('vo-' + s.vo); return { ...s, im, vid }; });
        au.play('title'); this.next(); this.last = performance.now(); this.raf = requestAnimationFrame((t) => this.frame(t));
    }
    async next() {
        const i = ++this.i; if (i >= this.shots.length) { this.finish(); return; }
        const s = this.shots[i]; this.prev = this.shots[i - 1] || null; this.t = 0; this.len = 99; this.cut = 0;
        const cap = $('#cine .cap'); cap.style.opacity = 0; if (s.vid && !s.vid.bad) { s.vid.currentTime = 0; s.vid.play().catch(() => { s.vid.bad = true; }); }
        if (i === 2) this.app.audio.fx('void', { delay: 0.3 }); if (i === 4) this.app.audio.fx('curtain', { vol: 0.5 }); if (i === 7) this.app.audio.fx('roar', { vol: 0.5, delay: 0.5 });
        setTimeout(() => { if (this.on && this.i === i) { cap.textContent = s.text; cap.style.opacity = 1; } }, i ? 450 : 900);
        const lead = i ? 350 : 800; let vo = 0;
        await new Promise((r) => setTimeout(r, lead)); if (!this.on || this.i !== i) return;
        const t0 = performance.now(); vo = await Promise.race([this.app.audio.say(s.vo, { force: true }), new Promise((r) => setTimeout(() => r(0), 1500))]); if (this.i !== i) return;
        const read = Math.max(3.6, s.text.length * 0.052); this.len = Math.max(vo ? vo + 0.7 : read, 3.7) + (performance.now() - t0) / 1000 + lead / 1000;
        if (s.vid && !s.vid.bad) s.vid.playbackRate = Math.max(0.55, Math.min(1, 5.1 / this.len));
    }
    frame(now) {
        if (!this.on) return; this.raf = requestAnimationFrame((t) => this.frame(t));
        const dt = Math.min(0.1, (now - this.last) / 1000), c = this.c, cv = c.canvas, d = Math.min(2, devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight; this.last = now; this.t += dt * (this.app.fast || 1);
        if (cv.width !== Math.round(W * d) || cv.height !== Math.round(H * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); }
        c.setTransform(d, 0, 0, d, 0, 0); c.fillStyle = '#0d0806'; c.fillRect(0, 0, W, H);
        const s = this.shots[this.i]; if (!s) return; const k = Math.min(1, this.t / 0.9), wipe = this.calm ? 1 : k;
        if (this.prev && k < 1) this.paint(c, this.prev, 1, W, H, 1);
        c.save(); if (k < 1) { if (this.calm || !this.prev) c.globalAlpha = k; else { c.beginPath(); const n = 11, e = 1 - (1 - wipe) ** 2; for (let i = 0; i < n; i++) { const r = Math.abs(Math.sin(i * 12.9 + this.i * 7.7) * 43758.5) % 1, x = Math.min(1, Math.max(0, e * 1.5 - r * 0.5)) * W; c.rect(0, H * i / n - 1, x, H / n + 2); } c.clip(); } }
        this.paint(c, s, Math.min(1, this.t / Math.max(4, this.len === 99 ? 6 : this.len)), W, H, 0); c.restore();
        const g = c.createLinearGradient(0, H * 0.62, 0, H); g.addColorStop(0, 'rgba(13,8,6,0)'); g.addColorStop(1, 'rgba(13,8,6,.72)'); c.fillStyle = g; c.fillRect(0, H * 0.6, W, H * 0.4);
        const b = Math.max(0, Math.min(H * 0.07, (H - W * 9 / 16) / 2 + H * 0.05)); c.fillStyle = '#0d0806'; c.fillRect(0, 0, W, b); c.fillRect(0, H - b, W, b);
        if (this.i === this.shots.length - 1 && this.t > this.len - 0.9) { c.fillStyle = `rgba(243,232,209,${Math.min(1, (this.t - this.len + 0.9) / 0.9)})`; c.fillRect(0, 0, W, H); }
        if (this.t >= this.len) this.next();
    }
    paint(c, s, k, W, H, still) {
        const v = s.vid && !s.vid.bad && s.vid.readyState >= 2 ? s.vid : null, im = v || s.im, iw = v ? v.videoWidth : im.naturalWidth, ih = v ? v.videoHeight : im.naturalHeight; if (!iw) return;
        const m = s.move, e = k * k * (3 - 2 * k), amt = v ? 0.35 : 1; let z, fx, fy;
        if (m[0] === 'zoom') { z = m[1] + (m[2] - m[1]) * e; z = 1 + (z - 1) * amt; fx = m[3]; fy = m[4]; } else { z = 1 + (m[1] - 1) * amt; fx = m[2] + (m[4] - m[2]) * e; fy = m[3] + (m[5] - m[3]) * e; if (v) { fx = 0.5 + (fx - 0.5) * 0.5; fy = 0.5; } }
        const fit = Math.max(W / iw, H / ih), tall = H > W * 1.1, sc = (tall ? Math.min(fit, W * 1.9 / iw) : fit) * z, w = iw * sc, h = ih * sc, sh = s.shake && !this.calm ? Math.sin(this.t * 37) * s.shake * 2.2 : 0;
        const X = Math.min(0, Math.max(W - w, W / 2 - fx * w)), Y = h < H ? (H - h) * 0.42 : Math.min(0, Math.max(H - h, H / 2 - fy * h)); c.drawImage(im, X + sh, Y + sh * 0.6, w, h);
        if (still) { c.fillStyle = 'rgba(13,8,6,.12)'; c.fillRect(0, 0, W, H); }
    }
    finish() { if (!this.on) return; this.on = false; cancelAnimationFrame(this.raf); this.app.audio.hush(); for (const s of this.shots) if (s.vid) { s.vid.pause(); s.vid.removeAttribute('src'); s.vid.load(); } this.shots = []; $('#cine').hidden = true; $('#cine').innerHTML = ''; this.done?.(); }
}

const petals = (n) => `<div class="petals" aria-hidden="true">${Array.from({ length: n }, () => `<i style="left:${Math.random() * 105}%;animation-duration:${6 + Math.random() * 7}s;animation-delay:-${Math.random() * 12}s;scale:${0.6 + Math.random()}"></i>`).join('')}</div>`;
export class ShowUI {
    constructor(app) { this.app = app; }
    /** pages: [{ bg, title, text: [..], petals, label }] then done(). */
    pages(list, done) {
        let i = 0; const el = $('#show'); this.app.view('show');
        const draw = () => { const p = list[i]; el.innerHTML = `<div class="pic" style="background-image:url(art/bg/${p.bg}.webp);background-position:${p.at || 'center'}"></div>${p.petals ? petals(26) : ''}<div class="words">${p.title ? `<h2>${p.title}</h2>` : ''}${p.text.map((t) => `<p>${txt(t)}</p>`).join('')}${p.html || ''}<div class="row" style="justify-content:center;margin-top:10px"><button class="btn red" data-ui="shownext">${p.label || 'Go on'}</button></div></div>`; p.on?.(); $('.btn.red', el).focus({ preventScroll: true }); };
        this.next = () => { i++; this.app.audio.hush(); if (i >= list.length) { this.next = null; el.innerHTML = ''; done(); } else draw(); }; draw();
    }
    ending(kind, done) {
        const E = ENDINGS[kind], G = this.app.G, a = this.app.audio; a.play('title'); a.fx('gong');
        this.pages([{ bg: E.bg, title: E.title, text: E.text, on: () => a.say(E.vo, { force: true }) }, { bg: 'home', text: EPILOGUE }, { bg: 'title', title: 'Ink Against the Void', text: [`${G.name} was twenty when he put down the rice. They tell it in the puppet theatre every new year, and the children always know the words.`, 'The world goes on, and so may you: there is somebody you might want to ask something, an Endless Scroll, and echoes in every land.'], label: 'Home' }], done);
    }
    wedding(id, done) {
        const G = this.app.G, C = COMPANIONS[id], a = this.app.audio, n = C.name.split(' ')[0], guests = Object.keys(G.spirits).filter((f) => FOES[f]); a.play('wedding');
        const heard = G.comp[id].ch, others = Object.keys(COMPANIONS).filter((c) => c !== id && G.comp[c].joined).map((c) => COMPANIONS[c].name.split(' ')[0]);
        this.pages([
            { bg: 'home', title: 'The day', text: ['And now, the part the children always ask for.', `${C.proposal}. Grandmother Shou has been painting the invitations for a week, and has invited everybody, and by everybody she means everybody.`], on: () => a.say('wedding', { force: true }) },
            { bg: `wed-${id}`, at: 'center 30%', petals: true, text: [`"${C.vow}"`], on: () => a.say(id + '-vow', { force: true }), label: 'Say your own' },
            { bg: `wed-${id}`, at: 'center 30%', petals: true, text: [`You had a speech. You have forgotten all of it. What you say is: "${n}. I was up to my knees in rice, and I thought that was the whole world. ${heard >= 5 ? 'Then you let me tie that knot badly, and stay.' : 'Then you sat down by my fire.'} Come home with me. Every day. That is the speech."`, 'It turns out to be enough.'], label: 'Kiss' },
            { bg: `wed-${id}`, at: 'center 20%', petals: true, title: `${esc(G.name)} and ${n}`, text: [others.length ? `${others.join(', ')} throw rice. You know exactly how much work went into that rice.` : 'Somebody throws rice. You know exactly how much work went into that rice.', guests.length ? `The guests you let go have all come: ${guests.slice(0, 9).map((g) => 'the ' + FOES[g].name.replace(/^The /, '')).join(', ')}${guests.length > 9 ? ` and ${guests.length - 9} more` : ''}. The Kasa-obake cries on everyone. It is an umbrella. It cannot help it.` : 'It is a small wedding, and nobody would change a thing.', 'And if there is a little white left at the edge of the picture, that is on purpose.'], on: () => a.fx('applause'), label: 'Home, together' },
        ], done);
    }
}
export { openSheet, closeSheet, por, ic, esc };
