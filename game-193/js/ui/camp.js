// The campfire at the end of every journey. Sit down beside one person; if they trust you, they go on with their story.
import { $, esc, txt, num, por, doo, ic } from './core.js';
import { COMPANIONS, COMPANION_IDS, VOICE } from '../sim/data/companions.js';
import { REGIONS } from '../sim/data/regions.js';
import { MATS } from '../sim/data/base.js';
import { bondOf } from '../sim/stats.js';
import * as J from '../sim/journey.js';
export class CampUI {
    constructor(app) { this.app = app; this.page = 0; }
    begin() { this.page = 0; this.at = ''; }
    /** One line of each chapter is spoken aloud, on the page where it is said, and stops when the page is turned. */
    speak() {
        const c = this.app.G.camp, sc = this.choosing ? null : c?.scene, at = sc ? [c.region, (c.sat || []).length, sc.who, sc.ch, this.page, sc.said].join() : ''; if (this.at === at) return; if (this.at) this.app.audio.hush(); this.at = at;
        if (sc && sc.ch !== undefined && sc.said === undefined && this.page === VOICE[sc.who][sc.ch]) this.app.audio.say(`${sc.who}-c${sc.ch + 1}`, { force: true });
    }
    render() {
        const G = this.app.G, c = G.camp, el = $('#camp'); if (!c) return;
        const R = REGIONS.find((r) => r.id === c.region), sc = c.scene, n = (c.sat || []).length; let low;
        if (this.n !== n) { this.n = n; this.choosing = false; this.page = 0; }
        const left = J.SITS - (c.sat || []).length, more = left > 0 && COMPANION_IDS.some((id) => G.comp[id].joined && !(c.sat || []).includes(id)), over = (l = 'Sleep, and home in the morning') => `<button class="btn ${more ? '' : 'red'}" ${doo({ t: 'breakcamp' })} data-k="go">${l}</button>${more ? '<button class="btn red" data-ui="campmore" data-k="more">Sit beside somebody else</button>' : ''}`;
        if (!sc || this.choosing) {
            low = `<h2>${c.won ? (c.region ? (c.road === 'near' ? `Past the gate: ${R.name}` : `Through ${R.name.replace(/^The /, 'the ')}`) : `The Endless Scroll, page ${c.floor}`) : c.region ? 'Home the short way' : `The Endless Scroll, page ${c.floor}`}</h2><p class="dim">${Object.entries(c.got).filter(([, v]) => v).map(([k, v]) => `${ic(MATS[k].icon)} ${num(v)} ${MATS[k].name.toLowerCase()}`).join(' &nbsp; ') || 'Nothing but sore feet.'}</p><p>${left > 1 ? 'The fire is going. There is time to sit with two of them.' : 'The fire is lower. One more.'}</p>
                <div class="faces">${COMPANION_IDS.filter((id) => G.comp[id].joined && !(c.sat || []).includes(id)).map((id) => { const st = J.chapterReady(G, id); return `<button class="face ${st ? 'story' : ''}" ${doo({ t: 'sit', id })} data-k="sit-${id}"><img src="${por(id, true)}" alt=""><b>${COMPANIONS[id].name.split(' ')[0]}</b><small>${st ? 'wants to talk' : '♥'.repeat(bondOf(G, id)) || 'a new friend'}</small></button>`; }).join('')}</div>`;
        } else {
            const C = COMPANIONS[sc.who], ch = sc.ch !== undefined ? C.chapters[sc.ch] : null;
            let body, foot;
            if (!ch) { body = `<p>${txt(sc.small)}</p><p class="dim">You sit a while. The fire does most of the talking. (Closer to ${C.name.split(' ')[0]}.)</p>`; foot = over(); }
            else if (this.page < ch.text.length - 1 && sc.said === undefined) { body = `<p>${txt(ch.text[this.page])}</p>`; foot = '<button class="btn red" data-ui="camppage" data-k="go">Listen</button>'; }
            else if (sc.said === undefined) { body = `<p>${txt(ch.text[ch.text.length - 1])}</p><p class="dim">${txt(ch.q)}</p>`; foot = ch.a.map((a, i) => `<button class="btn" ${doo({ t: 'answer', i })} data-k="a${i}">${txt(a[0])}</button>`).join(''); }
            else { body = `<p>${txt(ch.a[sc.said][1])}</p>`; foot = over(); }
            low = `<div class="talk"><img src="${por(sc.who, true)}" alt="${esc(C.name)}"><div class="grow"><h3>${C.name}${ch ? ` <small>${ch.title}</small>` : ''}</h3>${body}</div></div><div class="row end" style="margin-top:8px">${foot}</div>`;
        }
        this.speak();
        if (!$('.sit', el)) el.innerHTML = '<div class="glow"></div><div class="sit"></div><div class="low"></div><div style="position:absolute;right:calc(8px + var(--sr));top:calc(8px + var(--st))"><button class="ibtn" data-ui="menu" aria-label="Menu" style="background:rgba(20,16,26,.7);color:#f6e7c8">☰</button></div>';
        const who = ['hero', ...COMPANION_IDS.filter((id) => G.comp[id].joined)].slice(0, 7), key = who.join() + this.app.heroPup();
        if (this.sat !== key) { this.sat = key; $('.sit', el).innerHTML = who.map((id) => `<img src="art/pup/${id === 'hero' ? this.app.heroPup() : id}.webp" alt="">`).join(''); }
        $('.low', el).innerHTML = `<div>${low}</div>`; $('.low', el).scrollTop = 0;
        $('.btn.red, .btn, .face', $('.low', el))?.focus({ preventScroll: true });
    }
}
