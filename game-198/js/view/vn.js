// The visual novel layer: the painted stage and the dialogue box. It renders G.scene, which the sim's scene runner
// keeps up to date, types each line out and asks main.js to move on. It never interprets a script itself.

import { ART, CGS, img } from '../assets.js';
import { CAST, GIRLS } from '../sim/data/cast.js';
import { STORY } from '../sim/game.js';
import { parseLine } from '../sim/scene.js';

const $ = (id) => document.getElementById(id);
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
/** *stress* becomes <em>. */
export const rich = (s) => esc(s).replace(/\*(.+?)\*/g, '<em>$1</em>');

/** The first n visible characters of a line with *stress* marks in it, as HTML. */
export function typed(text, n) {
    let out = '', em = false, left = n;
    for (const ch of text) {
        if (ch === '*') { out += em ? '</em>' : '<em>'; em = !em; continue; }
        if (left-- <= 0) break;
        out += esc(ch);
    }
    return out + (em ? '</em>' : '');
}

export class VN {
    constructor({ audio, settings, fast = 1 }) {
        Object.assign(this, { audio, settings, fast });
        [this.front, this.back] = document.querySelectorAll('#bg .pic');
        this.bgKey = null; this.cgKey = null; this.actors = new Map();
        this.key = null; this.text = ''; this.len = 0; this.shown = 0; this.typing = false;
        this.auto = false; this.skipping = false; this.wait = 0; this.log = []; this.name = 'Robin';
        this.onAdvance = null; this.onChoose = null;
        $('dlg-box').addEventListener('click', (e) => { if (!e.target.closest('button')) this.tap(); });
        $('stage').addEventListener('click', () => this.tap());
        $('dlg-choices').addEventListener('click', (e) => { const b = e.target.closest('button[data-i]'); if (b) this.onChoose?.(+b.dataset.i); });
    }

    fill(t) { return t.replace(/\{name\}/g, this.name); }

    // ------------------------------------------------------------ the stage
    setBg(id) {
        if (id === this.bgKey) return;
        this.bgKey = id;
        if (!id) { this.front.classList.remove('on'); this.back.classList.remove('on'); return; }
        const src = id === 'title' ? ART.title() : ART.bg(id), im = img(src);
        const show = () => {
            if (this.bgKey !== id) return;
            this.back.style.backgroundImage = `url("${src}")`;
            this.back.classList.add('on'); this.front.classList.remove('on');
            [this.front, this.back] = [this.back, this.front];
        };
        if (im.complete) show(); else { im.addEventListener('load', show, { once: true }); im.addEventListener('error', show, { once: true }); }
    }
    setCg(id) {
        if (!CGS.has(id)) id = null;
        if (id === this.cgKey) return;
        this.cgKey = id;
        const el = $('cg');
        el.classList.toggle('on', !!id);
        if (id) el.firstElementChild.style.backgroundImage = `url("${ART.cg(id)}")`;
    }
    setActors(list, speaking) {
        const want = new Set(list.map((a) => a.id));
        for (const [id, el] of this.actors) if (!want.has(id)) { this.actors.delete(id); el.classList.add('enter'); setTimeout(() => el.remove(), 260); }
        for (const a of list) {
            let el = this.actors.get(a.id);
            if (!el) {
                el = document.createElement('div');
                el.innerHTML = `<img alt="${esc(CAST[a.id].name)}" draggable="false">`;
                el.className = 'actor enter';
                $('actors').appendChild(el);
                this.actors.set(a.id, el);
                void el.offsetWidth;
            }
            const src = ART.por(a.id, a.expr), pic = el.firstElementChild, im = img(src);
            if (el.dataset.src !== src) {
                el.dataset.src = src;
                const put = () => { if (el.dataset.src === src) pic.src = src; };          // no flash of nothing between looks
                if (im.complete) put(); else im.addEventListener('load', put, { once: true });
            }
            el.className = `actor p-${list.length === 1 ? 'c' : a.pos} who-${a.id}${a.id === speaking ? ' speaking' : ''}`;
        }
        $('actors').classList.toggle('many', list.length > 1);
        $('actors').classList.toggle('hush', !list.some((a) => a.id === speaking));      // narration: nobody is in the shade
    }
    clear() { this.setActors([], null); this.setCg(null); this.key = null; }

    // ------------------------------------------------------------ the scene
    render(G) {
        const S = G?.scene, dlg = $('dlg');
        dlg.hidden = !S;
        if (!S) { if (this.key) this.audio.stopVoice(); this.key = null; return; }
        const st = S.stage, cur = S.cur;
        if (st.bg) this.setBg(st.bg);
        this.setCg(st.cg);
        this.setActors(st.actors, cur?.who);
        if (!cur) return;
        const key = `${S.id}|${S.pc}`;
        if (key === this.key) return;
        this.key = key;
        const box = $('dlg-choices');
        if (cur.choice) {                                       // the line before it stays on screen above the answers
            // (after loading a save it was never shown, so look it up)
            let k = S.pc - 1, L = null;
            while (k >= 0 && (L = parseLine(STORY[S.id].lines[k])).kind !== 'say') k--;
            if (k >= 0 && this.text !== this.fill(L.text)) this.line(L);
            this.finish();
            $('dlg-more').hidden = true;
            box.innerHTML = cur.choice.map((o, n) => `<button class="btn choice" data-i="${o.i}"><span class="k">${n + 1}</span><span>${rich(this.fill(o.t))}</span></button>`).join('');
            this.skipping = false;
            return;
        }
        box.innerHTML = '';
        this.line(cur);
        if (!this.skipping) this.audio.say(cur.who, cur.text); else this.audio.stopVoice();
        if (this.skipping || this.settings.speed >= 50) this.finish();
    }
    line(cur) {
        const who = cur.who === 'n' ? '' : cur.who === 'you' ? this.name : CAST[cur.who].name;
        $('dlg-name').textContent = who;
        $('dlg-name').hidden = !who;
        $('dlg-box').style.setProperty('--who', CAST[cur.who]?.color || '#ffd58a');
        $('dlg-text').className = cur.who === 'n' ? 'narr' : '';
        this.text = this.fill(cur.text); this.len = this.text.replace(/\*/g, '').length;
        this.shown = 0; this.typing = true; this.wait = 0;
        $('dlg-text').innerHTML = ''; $('dlg-more').hidden = true;
        this.log.push({ who, text: this.text }); if (this.log.length > 150) this.log.shift();
    }
    finish() {
        this.typing = false; this.shown = this.len;
        $('dlg-text').innerHTML = rich(this.text);
        $('dlg-more').hidden = false;
    }
    tap() {
        if ($('dlg').hidden) return;
        if (this.typing) { this.finish(); return; }
        if ($('dlg-choices').children.length) return;
        this.onAdvance?.();
    }
    choose(n) { $('dlg-choices').children[n]?.click(); }
    tick(dt) {
        if ($('dlg').hidden) return;
        if (this.typing) {
            const before = Math.floor(this.shown);
            this.shown += dt * 46 * this.settings.speed * this.fast;
            if (this.shown >= this.len) this.finish();
            else if (Math.floor(this.shown) !== before) $('dlg-text').innerHTML = typed(this.text, Math.floor(this.shown));
            return;
        }
        if (this.auto && !$('dlg-choices').children.length) {
            if (this.audio.speaking) { this.wait = Math.max(0, 0.2 + Math.min(4.5, this.len / 32)); return; }        // let her finish; then a short breath
            this.wait += dt * this.fast;
            if (this.wait >= 1 + Math.min(4.5, this.len / 32)) { this.wait = 0; this.onAdvance?.(); }
        }
    }
    /** Pictures likely to be wanted soon. */
    static warm() { ['oddlot', 'grubb', 'pell'].forEach((g) => img(ART.por(g))); GIRLS.forEach((g) => ['neutral', 'happy', 'shy', 'sad', 'cross'].forEach((e) => img(ART.por(g, e)))); }
}
