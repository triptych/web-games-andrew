// The big moments: people talking, a new girl stepping into the light, and the Grand Gala. Methods of UI. A tap moves each one on.

import { GIRLS, GIRL_IDS, BOOTHS, EVENTS } from './sim/data.js';
import { PERKS, GOWNS, statText } from './sim/troupe.js';
import { nextScene, BOWS, TITLES } from './story.js';
import { sprite, icon, dressed } from './view/assets.js';
import { MASTERY, PAIRS } from './sim/data.js';
import { $, stars, ic, por, face, fmt, pips } from './bits.js';

/** Where each girl stands on the stage, as a share of its width, and what flies up when she bows. */
const SPOT = { sylvie: .175, pip: .258, roxy: .34, mei: .42, bella: .5, anaya: .582, luna: .664, mimi: .748, choco: .83 }, PIECE = { sylvie: 'arrow', pip: 'pie', roxy: 'die', bella: 'note', luna: 'cardstar', mimi: 'heart', choco: 'floss', mei: 'lantern', anaya: 'puppet' };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export const Shows = {
    // ------------------------------------------------------------------ people talking
    /** Called every frame while nothing is open. Speaks at most two scenes each time the light changes. */
    maybeTalk(G) {
        const key = G.day + G.phase + G.opened;
        if (this.talkKey !== key) { this.talkKey = key; this.said = 0; this.quiet = performance.now() + 700; }
        if (!this.stories || performance.now() < this.quiet) return;
        const s = this.said > 1 ? null : nextScene(G);
        if (s) { this.said++; this.talk(s); }
        else if (G.phase === 'night' && !G.opened && G.guest && !G.job && !G.draft && this.askedStar !== G.day) { this.askedStar = G.day; this.open('star'); }
    },
    talk(s) { this.scene = s; this.line = 0; this.act({ t: 'seen', id: s.id }); this.open('scene'); this.speak(); },
    speak() {
        const s = this.scene, [g, mood, text] = s.lines[this.line], others = [...new Set(s.lines.map((l) => l[0]))], left = others.indexOf(g) % 2 === 0;
        $('scene-title').innerHTML = s.title ? `${s.title} ${pips(s.rank, 5, 'hearts')}` : ''; $('scene-title').hidden = !s.title;
        const el = $('scene-face'); el.className = left ? '' : 'right'; el.innerHTML = face(g, mood); void el.offsetWidth; el.classList.add('in');
        $('scene-name').textContent = GIRLS[g].name; $('scene-name').style.background = GIRLS[g].color;
        const p = $('scene-text'), last = this.line === s.lines.length - 1; $('scene-perk').textContent = last && s.rank ? `Friendship ${s.rank}: ${PERKS[s.rank]}` : '';
        $('scene-next').textContent = last ? 'Close' : 'Next';
        clearInterval(this.typing); let n = 0; const calm = this.settings.calm; p.textContent = calm ? text : ''; p.setAttribute('aria-label', text);
        if (!calm) this.typing = setInterval(() => { n += 2; p.textContent = text.slice(0, n); if (n % 6 === 0) this.audio.blip(g); if (n >= text.length) { clearInterval(this.typing); this.typing = null; } }, 24);
    },
    nextLine() {
        const s = this.scene; if (!s) return;
        if (this.typing) { clearInterval(this.typing); this.typing = null; $('scene-text').textContent = s.lines[this.line][2]; return; }
        if (++this.line >= s.lines.length) this.endTalk(); else this.speak();
    },
    endTalk() { clearInterval(this.typing); this.typing = null; const cb = this.scene?.then; this.scene = null; this.close('scene'); this.quiet = performance.now() + 350; this.refresh(true); cb?.(); },

    // ------------------------------------------------------------------ somebody steps into the light
    async reveal(G, e) {
        const g = e.girl, d = GIRLS[g], o = G.girls[g], kind = e.type, tag = (this.showing = {});
        const box = $('reveal-in'), old = { max: d.hp, atk: d.atk };
        box.className = kind; box.style.setProperty('--c', d.color); box.innerHTML = '<div class="beam"></div>';
        this.open('reveal'); this.audio.drum();
        await wait(this.settings.calm ? 80 : 720); if (this.showing !== tag) return;
        const k = (s) => 1 + .25 * (s - 1);
        box.innerHTML = `<div class="beam on"></div><div class="rays"></div><canvas data-sprite="${g}${kind === 'gown' || o.gown === 1 ? '-g' : ''} ${kind === 'copy' ? 'idle' : 'joy'}"></canvas><h2>${d.name}</h2>` + ({
            joined: `<p class="job">${d.job}</p><p class="quote">“${d.line}”</p><div class="two"><p>${ic('sun')} <b>${d.skill}</b> ${d.short}.</p><p>${ic('moon')} <b>${BOOTHS[d.booth].name}</b> ${BOOTHS[d.booth].text}</p></div>`,
            starup: `<p class="big3">${[1, 2, 3].map((i) => `<i class="${i <= e.star ? 'on' : ''}" style="--d:${i * .22}s">★</i>`).join('')}</p><div class="two"><p>${ic('hp')} ${fmt(old.max * k(e.star - 1))} <b>→ ${fmt(old.max * k(e.star))}</b> base health</p><p>${ic('fight')} ${fmt(old.atk * k(e.star - 1))} <b>→ ${fmt(old.atk * k(e.star))}</b> base attack</p></div><p class="quote">A new way to do her act: choose it in Squad.</p>`,
            gown: `<p class="job">${GOWNS[g].name}</p><p class="quote">Made to measure, and paid for by the crowd.</p><div class="two"><p>${ic('dress')} ${statText(GOWNS[g].st)}, for good</p><p>${ic('squad')} She can change back in Squad</p></div>`,
            copy: `<p class="job">She has told a friend how good it is here.</p><p>${stars(o.star)}</p><p>${pips(e.dup, e.need)}</p><p class="quote">${e.need - e.dup} more for her next star</p>`,
            keepsake: `<p class="job">Her star is as high as they go.</p><p class="quote">She leaves a keepsake worth ${ic('gold')} ${e.gold}</p>`,
        }[kind] || '') + `<button class="btn primary big" data-close>${kind === 'joined' ? 'Welcome!' : 'Wonderful!'}</button>`;
        this.paint(); this.view.sparkle?.();
        if (kind === 'joined') this.audio.cheer(g); else this.audio.onEvents([{ type: 'starshow', n: kind === 'starup' ? e.star : 1 }]);
        box.querySelector('button')?.focus({ preventScroll: true });
    },

    /** A booth has learned everything there is to learn. */
    async mastered(b) {
        const tag = (this.showing = {}), box = $('reveal-in'); box.className = 'mastery'; box.style.setProperty('--c', '#ffc53d'); box.innerHTML = '<div class="beam"></div>'; this.open('reveal'); this.audio.drum();
        await wait(this.settings.calm ? 80 : 720); if (this.showing !== tag) return;
        box.innerHTML = `<div class="beam on"></div><div class="rays"></div><canvas data-sprite="booth-${b} v2"></canvas><h2>Mastered!</h2><p class="job">${BOOTHS[b].name}</p><div class="two one"><p>${ic('trophy')} <b>${MASTERY[b].name}</b> ${MASTERY[b].text}</p></div><p class="quote">The trophy goes up over the door, for everyone to see.</p><button class="btn primary big" data-close>Wonderful!</button>`;
        this.paint(); this.view.sparkle?.(); this.audio.fanfare(); box.querySelector('button').focus({ preventScroll: true });
    },

    // ------------------------------------------------------------------ the Grand Gala
    async gala(G, again) {
        const tag = (this.showing = {}), el = $('gala-in'), on = () => this.showing === tag && this.top() === 'gala', calm = this.settings.calm;
        this.audio.play('gala', true); this.galaOn = true; this.open('gala'); this.spot(null); this.cast(G);
        const T = G.tally, medal = G.galaDay <= 21 ? ['Golden', '#ffd24a'] : G.galaDay <= 27 ? ['Silver', '#dfe6f2'] : ['Bronze', '#e0a06a'];
        const show = (html, cls = '') => { el.className = cls; el.innerHTML = html; this.paint(); };
        const beat = async (s) => { this.hurried = false; for (let t = 0; t < s * 20 && on() && !this.hurried; t++) await wait(50); return on(); };
        show('<h2>The Grand Gala</h2><p>Every seat is taken. Even the Duke has bought a season ticket.</p>', 'open'); if (!(await beat(calm ? 5 : 4.5))) return;
        for (const g of ['sylvie', 'pip', 'roxy', 'luna', 'mimi', 'choco', 'mei', 'anaya', 'bella'].filter((q) => G.girls[q])) {
            const o = G.girls[g], d = GIRLS[g]; this.spot(g);
            // what she did most of, against what is usual; nobody is thanked for nothing
            const best = [[o.fought, 'battles', 20], [o.dealt, 'damage', 60000], [o.encores, 'Encores', 40], [o.nights, 'nights at a booth', 14], [o.earned, 'gold for the show', 9000]].filter(([n]) => n > 0).sort((a, b) => b[0] / b[2] - a[0] / a[2]).slice(0, 3);
            show(`<div class="bow" style="--c:${d.color}">${face(g, 0)}<canvas data-sprite="${g} ult"></canvas><h3>${d.name}</h3><p class="quote">“${BOWS[g]}”</p><p class="nums">${best.map(([n, t]) => `<span>${fmt(n)} ${t}</span>`).join('')}</p></div>`, 'one'); this.audio.blip(g, true);
            if (!(await beat(4.2))) return;
        }
        this.spot(null); this.bowing = 'all';
        show(`<div class="medal" style="--c:${medal[1]}"><b>${medal[0]} Season</b><span>${G.galaDay} days</span></div><p class="nums"><span>${fmt(T.encore || 0)} Encores</span><span>${G.finales || 0} Grand Finales</span><span>${Object.keys(G.pairs).length} of ${Object.keys(PAIRS).length} pair moves</span><span>${T.jackpot || 0} jackpots</span><span>${T.wish || 0} wishes granted</span><span>${fmt(T.pay || 0)} happy customers</span></p>`, 'sum'); if (!(await beat(8))) return;
        show('<p class="credits"><b>Twilight Midway</b> · Paintings by fal and ElevenLabs · Music and voices by ElevenLabs · Played by you</p>', 'roll'); if (!(await beat(5))) return;
        show('<h2>The road goes on</h2><button class="btn primary big" data-close>Back to the midway</button>', 'end');
        el.querySelector('button').focus({ preventScroll: true });
        if (!again) this.view.fx.clear();
    },
    /** The troupe itself on the stage, in whatever each of them wears now. Whoever bows steps forward and does her piece. */
    cast(G) {
        const c = $('gala-cast'), x = c.getContext('2d'), W = c.width, H = c.height, who = Object.keys(SPOT).filter((g) => G.girls[g]); let last = 0;
        const draw = (now) => {
            if (!this.galaOn) return; requestAnimationFrame(draw); if (now - last < 30) return; last = now;
            const t = now / 1000; x.clearRect(0, 0, W, H);
            for (const g of who.sort((a, b) => (a === this.bowing) - (b === this.bowing))) {
                const on = this.bowing === g, k = on ? Math.min(1, (now - this.bowAt) / 500) : 0, beat = on ? ((now - this.bowAt) / 1000) % 2.6 : 0, p = SPOT[g] * 9, all = this.bowing === 'all';
                const pose = on ? (beat < .5 ? 'walk' : beat < 1.5 ? 'ult' : 'joy') : all ? 'joy' : Math.sin(t * .9 + p) > .93 ? 'joy' : 'idle', hop = pose === 'joy' ? Math.abs(Math.sin(t * 6 + (all ? p : 0))) * 20 : 0, br = Math.sin(t * 3 + p) * .016;
                const X = SPOT[g] * W, Y = H * (.832 + .012 * Math.sin(p * 2)) + 14 * k; x.fillStyle = 'rgba(40,14,30,.35)'; x.beginPath(); x.ellipse(X, Y, 62 - hop, 11, 0, 0, 7); x.fill();
                sprite(x, dressed(g, G.girls[g].gown === 1), pose, X, Y - hop, 244 * (1 + .07 * k), { sy: 1 + br, sx: 1 - br, flip: SPOT[g] > .55 });
                if (on && !this.settings.calm) for (let i = 0; i < 7; i++) { const q = (t * .45 + i / 7) % 1; icon(x, PIECE[g], X + Math.sin(i * 2.4) * (40 + 110 * q), Y - 120 - 250 * q, 40 * Math.sin(q * Math.PI), q * 3 + i, 1 - q); }
            }
        };
        requestAnimationFrame(draw);
    },
    /** The painting moves closer to whoever is bowing, and the light finds her. */
    spot(g) {
        const el = $('gala-pic'), W = innerWidth, H = innerHeight, w = Math.max(W, H * 1680 / 938), h = w * 938 / 1680, X = SPOT[g]; this.bowing = g; this.bowAt = performance.now();
        const flat = H < 480, up = W < H, all = !X && up;                 // sideways phones: lift the stage above a slim panel; upright: stroll along the whole line
        const k = X ? Math.max(flat ? 1.1 : 1.35, H / h * 1.35) : flat ? 1.12 : 1.04, x = all ? (this.strolled = !this.strolled) ? -w * k * .1 : W - w * k * .9 : Math.min(0, Math.max(W - w * k, W / 2 - (X ?? .5) * w * k)), y = Math.min(0, Math.max(H - h * k, (X ? (flat ? .42 : .36) : flat ? .3 : .5) * H - (X || flat ? .66 : .5) * h * k));
        if (all && !this.settings.calm) { clearTimeout(this.stroll); this.stroll = setTimeout(() => { if (this.galaOn && !SPOT[this.bowing]) { const b = this.bowing; this.spot(null); this.bowing = b; } }, 5600); }
        Object.assign(el.style, { width: w + 'px', height: h + 'px', transform: `translate(${x}px, ${y}px) scale(${k})`, transition: this.settings.calm ? 'none' : all ? 'transform 5.5s ease-in-out' : '' }); el.classList.toggle('lit', !!X); if (X) el.style.setProperty('--x', X * 100 + '%');
    },
    endGala() { this.galaOn = false; this.bowing = null; this.showing = null; this.close('gala'); this.refresh(true); },
};
export { GIRL_IDS, EVENTS, TITLES, por };
