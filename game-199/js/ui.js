// The page around the lane: screens, the HUD, the ball rack, tips, score pops and results. Reads G; never changes it.

import { VERSION, BALLS, BALL_IDS, BONUS } from './config.js';
import { ALLEYS, WALLS, PER_ALLEY, wallInfo, isLast } from './sim/game.js';
import { open as unlocked } from './save.js';

const $ = (id) => document.getElementById(id);
const put = (el, v) => { if (el.textContent !== String(v)) el.textContent = v; };
const fmt = (n) => Math.round(n).toLocaleString('en');
const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five'];

export class UI {
    constructor() {
        this.stack = []; $('version').textContent = `v${VERSION}`;
        // a finger that opened a screen must not press something in it as it lifts
        this.downIn = null;
        addEventListener('pointerdown', (e) => { this.downIn = e.target.closest?.('.screen') || null; }, { capture: true });
        for (const s of document.querySelectorAll('.screen')) s.addEventListener('click', (e) => { if (e.detail && this.downIn !== s) { e.stopImmediatePropagation(); e.preventDefault(); } }, { capture: true });
        this.rack = BALL_IDS.map((id, i) => {
            const b = document.createElement('button'); b.className = 'ball'; b.dataset.ball = id; b.title = `${BALLS[id].name} (${i + 1})`;
            b.innerHTML = `<img src="art/icon-${id}.webp" alt="" draggable="false"><span>${BALLS[id].short}</span><em></em>`;
            $('rack').append(b); return b;
        });
        for (let i = 0; i < 5; i++) $('balls-left').append(document.createElement('i'));
    }

    // ------------------------------------------------------------------ screens
    top() { return this.stack[this.stack.length - 1] || null; }
    open(id) {
        this.stack = this.stack.filter((s) => s !== id).concat(id);
        this.stack.forEach((s, i) => { $(s).hidden = i !== this.stack.length - 1; $(s).style.zIndex = 50 + i; });
        const sheet = $(id).querySelector('.sheet'); if (sheet) sheet.scrollTop = 0;
        (id === 'map' ? $(id).querySelector('.next') : null || this.controls(id).find((b) => b.classList.contains('primary')) || this.controls(id)[0])?.focus({ preventScroll: true });
    }
    back() {
        const id = this.stack.pop(); if (id) $(id).hidden = true;
        const t = this.top(); if (t) { $(t).hidden = false; this.controls(t)[0]?.focus({ preventScroll: true }); }
    }
    closeAll() { for (const id of this.stack) $(id).hidden = true; this.stack = []; document.activeElement?.blur?.(); }
    controls(id) { return [...$(id).querySelectorAll('button, input')].filter((b) => !b.disabled && b.getClientRects().length); }
    move(d) { const l = this.controls(this.top()); if (l.length) l[(l.indexOf(document.activeElement) + d + l.length) % l.length].focus(); }

    title(P, canContinue) {
        $('btn-continue').hidden = !canContinue;
        $('btn-play').classList.toggle('primary', !canContinue);
        put($('endless-best'), P.best ? `best ${fmt(P.best)}` : '');
    }

    map(P) {
        put($('map-stars'), `★ ${P.totalStars} / ${WALLS.length * 3}`);
        const next = WALLS.findIndex((_, i) => !P.stars[i] && unlocked(P, i));
        $('alleys').replaceChildren(...ALLEYS.map((al, a) => {
            const s = document.createElement('section'); s.className = 'alley';
            s.innerHTML = `<header style="background-image:linear-gradient(transparent, rgba(0,0,0,.45)),url(art/back-${al.id}.webp)"><h3>${al.name}</h3><p>${al.blurb}</p></header><div class="walls"></div>`;
            for (let i = a * PER_ALLEY; i < (a + 1) * PER_ALLEY; i++) {
                const b = document.createElement('button'), ok = unlocked(P, i), n = P.stars[i] || 0;
                b.dataset.wall = i; b.disabled = !ok; b.className = i === next ? 'next' : '';
                b.innerHTML = `${i + 1}<small>${ok ? '★'.repeat(n) + '☆'.repeat(3 - n) : '🔒'}</small>`;
                b.setAttribute('aria-label', `Wall ${i + 1}, ${WALLS[i].name}, ${ok ? `${n} of 3 stars` : 'locked'}`);
                s.lastChild.append(b);
            }
            return s;
        }));
        requestAnimationFrame(() => $('alleys').querySelector('.next')?.scrollIntoView({ block: 'center' }));
    }

    // ------------------------------------------------------------------ playing
    play(on) { for (const id of ['hud', 'deck', 'btn-pause']) $(id).hidden = !on; }
    hud(G, power) {
        const ready = G.phase === 'aim' && G.shots > 0, w = wallInfo(G);
        put($('hud-wall').firstChild, w.name); put($('hud-wall').lastChild, G.mode === 'endless' ? 'endless' : `★★★ in ${w.par}`);
        put($('hud-score').firstChild, fmt(G.score)); put($('hud-left').firstChild, G.bricks.length); put($('hud-left').lastChild, G.bricks.length === 1 ? 'brick' : 'bricks');
        this.rack.forEach((b, i) => {
            const id = BALL_IDS[i], n = id === 'classic' ? '∞' : G.stock[id];
            put(b.lastChild, n); b.disabled = n === 0; b.setAttribute('aria-pressed', String(G.ball === id));
            b.setAttribute('aria-label', `${BALLS[id].name}, ${id === 'classic' ? 'always there' : `${n} left`}`);
        });
        const slider = $('hook'), v = String(Math.round(G.hook * 100)); if (document.activeElement !== slider && slider.value !== v) slider.value = v;
        const btn = $('btn-bowl'), held = power !== null;
        btn.disabled = !ready; btn.classList.toggle('pure', held && power >= 0.88);
        put(btn.lastElementChild, held ? (power >= 0.88 ? 'Now!' : 'Let go near the top') : ready ? 'Hold to bowl' : 'Rolling');
        $('meter').firstChild.style.transform = `scaleX(${held ? power : 0})`;
        [...$('balls-left').children].forEach((d, i) => { d.classList.toggle('used', i >= G.shots); d.hidden = i >= G.shots + G.used; });
        $('balls-left').setAttribute('aria-label', `${G.shots} balls left`);
    }
    /** The part of the screen the controls leave to the lane, for the camera. */
    free(w, h, playing) {
        if (!playing) return { l: 0, t: 0, r: w, b: h };
        const d = $('deck').getBoundingClientRect(), i = $('hud-info').getBoundingClientRect();
        return w > h ? { l: 0, t: i.bottom, r: d.left, b: h } : { l: 0, t: i.bottom, r: w, b: d.top };
    }
    tip(text) { $('tip').hidden = !text; if (text) $('tip').lastElementChild.textContent = text; }
    banner(text) { const b = $('banner'); b.textContent = text; b.classList.remove('on'); void b.offsetWidth; b.classList.add('on'); }
    pop(p, text) {
        const box = $('pops'); if (box.children.length > 9) box.firstChild.remove();
        const b = document.createElement('b'); b.textContent = text; b.style.left = `${p.x}px`; b.style.top = `${p.y}px`; box.append(b); setTimeout(() => b.remove(), 950);
    }
    toast(text) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = text; $('toasts').append(t); setTimeout(() => t.remove(), 2650); }

    // ------------------------------------------------------------------ results
    result(G, { won, record, more }) {
        const end = G.mode === 'endless';
        $('res-pip').src = `art/pip-${won || record ? 'cheer' : 'shrug'}.webp`;
        const s = $('res-stars'); s.hidden = !won; s.innerHTML = [1, 2, 3].map((n) => `<i class="${n <= G.stars ? 'on' : ''}">★</i>`).join(''); s.setAttribute('aria-label', `${G.stars} of 3 stars`);
        const par = wallInfo(G).par;
        put($('res-head'), won ? (G.used === 1 ? 'Strike!' : G.used === 2 ? 'Spare!' : 'Wall down!') : end ? 'Out of balls' : 'Still standing');
        put($('res-text'), won ? (isLast(G) ? 'That was the last wall. Pip is speechless, for once.' : G.stars === 3 ? 'You could not do it much better.' : `Three stars takes ${NUMBERS[par]} ${par === 1 ? 'ball' : 'balls'}.`)
            : end ? (record ? 'A new record!' : 'Every wall you clear hands you a special ball. Save them for the steel.')
                : `${G.bricks.length} ${G.bricks.length === 1 ? 'brick' : 'bricks'} left. Take out what the others stand on.${more ? ' The next wall is open too, if you want a change.' : ''}`);
        const rows = won ? [['Balls used', G.used], ...(G.used < 3 ? [[G.used === 1 ? 'Strike bonus' : 'Spare bonus', fmt(G.used === 1 ? BONUS.strike : BONUS.spare)]] : []), ['Balls to spare', `${G.shots} × ${fmt(BONUS.ball)}`], ['Score', fmt(G.score)]] : end ? [['Walls cleared', G.wall], ['Score', fmt(G.score)]] : [];
        $('res-list').replaceChildren(...rows.flatMap(([a, b]) => { const t = document.createElement('dt'), d = document.createElement('dd'); t.textContent = a; d.textContent = b; return [t, d]; }));
        $('res-next').hidden = end || !(won || more) || isLast(G); $('res-map').hidden = false;
        put($('res-map'), end ? 'Title' : 'Walls'); $('res-map').dataset.act = end ? 'quit' : 'map';
        $('res-next').classList.toggle('primary', won); $('res-retry').classList.toggle('primary', !won);
        this.open('result');
    }
}
