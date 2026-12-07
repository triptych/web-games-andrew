// PAGEFORGE — DOM screens and HUD. Reads G; commands go back through callbacks passed in by main.js.
import { PAGES, PARTS, PART_ORDER, ELEMENTS } from './sim/data.js';
import { unlockedParts, pageAvailable, inkUsed } from './sim/game.js';

export const $ = (id) => document.getElementById(id);
const DIR_GLYPH = ['→', '↓', '←', '↑'];

export function toast(text) {
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = text;
    $('toasts').appendChild(t); setTimeout(() => t.remove(), 2500);
}

export function show(id, on = true) { $(id).hidden = !on; }
export function hideScreens() { for (const el of document.querySelectorAll('.screen')) el.hidden = true; }

/** a Mira portrait for each mood */
export function miraSrc(mood) { return `art/mira-${mood}.webp`; }

export function stars(n, el) {
    el.innerHTML = [1, 2, 3].map(i => `<span class="${i <= n ? '' : 'off'}">★</span>`).join('');
    el.setAttribute('aria-label', `${n} of 3 stars`);
}

/** the contents page: one button per page */
export function buildContents(G, onOpen) {
    const toc = $('toc'); toc.innerHTML = '';
    let nextMarked = false;
    PAGES.forEach((p, i) => {
        const b = document.createElement('button');
        const done = G.progress[p.id], avail = pageAvailable(G, i);
        b.className = 'page-btn' + (done ? ' done' : '');
        if (avail && !done && !nextMarked) { b.classList.add('next'); nextMarked = true; }
        b.disabled = !avail;
        b.innerHTML = `<b>${i + 1}</b><span>${avail ? p.name : '???'}</span><span class="st">${done ? '★'.repeat(done.stars) + '☆'.repeat(3 - done.stars) : avail ? '' : '🔒'}</span>`;
        b.setAttribute('aria-label', avail ? `Page ${i + 1}, ${p.name}${done ? `, ${done.stars} stars` : ''}` : `Page ${i + 1}, locked`);
        b.addEventListener('click', () => onOpen(p.id));
        toc.appendChild(b);
    });
    $('toc-parts').textContent = 'Parts in your book: ' + unlockedParts(G).map(t => PARTS[t].name).join(', ');
}

/** the palette of unlocked parts */
export function buildParts(G, tool, onPick) {
    const wrap = $('parts'); wrap.innerHTML = '';
    unlockedParts(G).forEach((t, i) => {
        const b = document.createElement('button');
        b.className = 'pbtn' + (tool.kind === 'part' && tool.part === t ? ' on' : '');
        b.dataset.part = t;
        b.title = `${PARTS[t].name}: ${PARTS[t].blurb}`;
        b.setAttribute('aria-label', PARTS[t].name);
        b.innerHTML = `<kbd>${i + 1}</kbd><img src="art/parts/${t}.webp" alt=""><small>${PARTS[t].name.replace('Rune ', '')}</small>`;
        b.addEventListener('click', () => onPick(t));
        wrap.appendChild(b);
    });
}

export function syncTools(G, tool, dir) {
    $('tool-erase').classList.toggle('on', tool.kind === 'erase');
    for (const b of document.querySelectorAll('.pbtn')) b.classList.toggle('on', tool.kind === 'part' && b.dataset.part === tool.part);
    $('tool-rot').innerHTML = `${DIR_GLYPH[dir]}<small>Turn</small>`;
    const running = !!G.run;
    const run = $('btn-run');
    run.classList.toggle('stop', running);
    run.innerHTML = running ? '■<small>Edit</small>' : '▶<small>Run</small>';
    run.setAttribute('aria-label', running ? 'Stop and edit the machine' : 'Run the machine');
    $('tool-clear').disabled = running; $('tool-erase').disabled = running; $('tool-rot').disabled = running;
    for (const b of document.querySelectorAll('.pbtn')) b.disabled = running;
    for (const b of document.querySelectorAll('.sp')) b.classList.toggle('on', +b.dataset.speed === G.speed);
    $('ink').textContent = `Ink ${running ? G.run.ink : inkUsed(G)}${G.page ? ` · par ${G.page.par.ink}` : ''}` + (running ? ` · tick ${G.run.tick}` : '');
}

export function setStatus(text, kind = '') { const s = $('status'); s.textContent = text; s.className = kind; }

export function elementName(e) { return ELEMENTS[e]?.name || e; }
export { PART_ORDER };
