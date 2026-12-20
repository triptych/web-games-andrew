/**
 * Navigator: a developer's resource explorer for the whole collection.
 * Every game with its art, audio, 3D models, docs, READMEs, guides, release
 * notes, status, builds and code, searchable, with a preview for each file.
 *
 * The URL hash holds the whole state, so any view can be linked or bookmarked:
 *   #/                       overview
 *   #/search?q=dragon        everything matching
 *   #/games?genre=cozy       game cards (or ?layout=table)
 *   #/game/game-160/audio    one game, one tab
 *   #/art?game=game-160&tag=portrait&q=owl&open=game-160/assets/art/puck.webp
 *   #/releases?type=fixed    the changelog, one entry per bullet
 *   #/files?dir=game-160     the folder tree
 */
import { gameIcon } from '../../js/gamedata.js';
import {
    loadAll, loadChangelog, fileUrl, githubUrl, ratingClass, deployed,
    KINDS, OWNERS, DOC_TAGS, IMAGE_TAGS, AUDIO_TAGS, CODE_TAGS,
} from './data.js';
import { renderMarkdown } from './md.js';
import { createPreview } from './preview.js';
import { renderLearn } from './learn.js';
import { esc, fmtBytes, fmtNum, fmtDate, ago, debounce, hi, terms, matches, ICON, kindIcon } from './util.js';

const mainEl = document.getElementById('main');
const searchEl = document.getElementById('search');
const sidebar = document.getElementById('sidebar');
const scrim = document.getElementById('scrim');

let db;
let preview;
let state = {};
let mainKey = '';
let observers = [];
let visibleFiles = [];

/* ── theme ───────────────────────────────────────────────── */

const savedTheme = (() => { try { return localStorage.getItem('navigator.theme'); } catch { return null; } })();
const prefersLight = matchMedia('(prefers-color-scheme: light)').matches;
document.documentElement.dataset.theme = savedTheme || (prefersLight ? 'light' : 'dark');
document.getElementById('theme-btn').addEventListener('click', () => {
    const t = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
    document.documentElement.dataset.theme = t;
    try { localStorage.setItem('navigator.theme', t); } catch { /* storage blocked */ }
});

/* ── routing ─────────────────────────────────────────────── */

const PARAMS = ['q', 'tag', 'game', 'sort', 'layout', 'dir', 'type', 'genre', 'rating', 'open'];

function parseHash() {
    const h = location.hash.replace(/^#\/?/, '');
    const [p, qs = ''] = h.split('?');
    const seg = p.split('/').filter(Boolean).map((s) => { try { return decodeURIComponent(s); } catch { return s; } });
    const params = Object.fromEntries(new URLSearchParams(qs));
    return { view: seg[0] || 'overview', id: seg[1] || '', tab: seg[2] || '', ...params };
}

function href(s) {
    let p = `#/${s.view === 'overview' ? '' : s.view}`;
    if (s.id) p += `/${encodeURIComponent(s.id)}`;
    if (s.tab) p += `/${encodeURIComponent(s.tab)}`;
    const qs = new URLSearchParams();
    for (const k of PARAMS) if (s[k]) qs.set(k, s[k]);
    const q = qs.toString();
    return q ? `${p}?${q}` : p;
}
const link = (view, extra = {}) => href({ view, ...extra });
const withOpen = (path) => href({ ...state, open: path });

function go(patch, replace = false) {
    const next = { ...state, ...patch };
    for (const k of Object.keys(next)) if (next[k] == null || next[k] === '') delete next[k];
    const h = href(next);
    if (replace) { history.replaceState(null, '', h); route(); } else location.hash = h;
}

function route() {
    state = parseHash();
    if (sidebar.classList.contains('open')) toggleMenu(false);
    const key = href({ ...state, open: '' });
    if (key !== mainKey) {
        mainKey = key;
        if (document.activeElement !== searchEl) searchEl.value = state.q || '';
        renderMain();
    }
    const f = state.open ? db.byPath.get(state.open) : null;
    if (f) preview.open(f); else preview.close();
    preview.setList(visibleFiles);
}

/** What a repo path in a document links to (see md.js). */
function linkFor(path) {
    if (db.byPath.has(path)) return { href: withOpen(path), path };
    const p = path.replace(/\/$/, '');
    if (db.gameById.has(p)) return { href: `#/game/${p}` };
    if (p === '' || db.dirSet.has(p)) return { href: link('files', { dir: p }) };
    return { href: githubUrl(p), external: true };
}

/* ── chrome: sidebar, search, keys ───────────────────────── */

function count(kind, tag) {
    return db.files.reduce((n, f) => n + (f.kind === kind && (!tag || f.tag === tag) ? 1 : 0), 0);
}

const NAV = () => [
    ['Explore'],
    ['overview', 'Overview', ICON.overview, '#/'],
    ['games', 'Games', ICON.games, link('games'), db.games.length],
    ['learn', 'Learn', ICON.guide, link('learn')],
    ['releases', 'Releases', ICON.release, link('releases')],
    ['status', 'Status', ICON.status, link('status')],
    ['Assets'],
    ['art', 'Art', ICON.image, link('art'), count('image')],
    ['audio', 'Audio', ICON.audio, link('audio'), count('audio')],
    ['models', '3D Models', ICON.model, link('models'), count('model')],
    ['builds', 'Builds', ICON.build, link('builds'), count('build')],
    ['Docs'],
    ['docs', 'All docs', ICON.doc, link('docs'), count('doc')],
    ['docs:readme', 'READMEs', ICON.readme, link('docs', { tag: 'readme' }), count('doc', 'readme')],
    ['docs:plan', 'Design plans', ICON.doc, link('docs', { tag: 'plan' }), count('doc', 'plan')],
    ['docs:guide', 'Guides & API', ICON.guide, link('docs', { tag: 'guide' }), count('doc', 'guide')],
    ['docs:changelog', 'Changelogs', ICON.release, link('docs', { tag: 'changelog' }), count('doc', 'changelog')],
    ['Source'],
    ['code', 'Code & data', ICON.code, link('code'), count('code') + count('data')],
    ['files', 'File tree', ICON.files, link('files'), db.files.length],
];

function renderNav() {
    document.getElementById('nav').innerHTML = NAV().map(([key, label, icon, url, n]) => {
        if (!label) return `<li class="nav-group">${esc(key)}</li>`;
        return `<li><a href="${url}" data-nav="${key}">${icon}<span>${esc(label)}</span>${n != null ? `<span class="count">${fmtNum(n)}</span>` : ''}</a></li>`;
    }).join('');
    const ix = db.index;
    const when = ix.generated ? `${fmtDate(ix.generated)} (${ago(ix.generated)})` : 'live from GitHub';
    document.getElementById('sidebar-foot').innerHTML = `
        <p>Index: ${esc(when)}</p>
        <p>${fmtNum(ix.files)} files · ${fmtBytes(ix.bytes)}</p>
        ${ix.commit ? `<p>Commit <a href="https://github.com/triptych/web-games-andrew/commit/${esc(ix.commit)}" target="_blank" rel="noopener"><code>${esc(ix.commit.slice(0, 7))}</code></a></p>` : ''}
        <p><a href="./">The Garden</a> · <a href="classic.html">Classic</a> · <a href="console/">Pocket</a></p>`;
    const b = document.getElementById('build');
    b.textContent = ix.commit ? ix.commit.slice(0, 7) : '';
    b.title = `Index generated ${when}`;
}

function markNav() {
    const key = state.view === 'docs' && state.tag && document.querySelector(`[data-nav="docs:${state.tag}"]`) ? `docs:${state.tag}` : state.view === 'game' ? 'games' : state.view;
    document.querySelectorAll('[data-nav]').forEach((a) => {
        if (a.dataset.nav === key) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    const ph = {
        overview: 'Search everything', search: 'Search everything', games: 'Search games', art: 'Search art', audio: 'Search audio',
        models: 'Search 3D models', docs: 'Search docs', code: 'Search code & data', builds: 'Search builds', releases: 'Search release notes',
        status: 'Search status', files: 'Search file paths', game: 'Search this game', learn: 'Search tutorials and games',
    };
    searchEl.placeholder = ph[state.view] || 'Search';
}

const typed = debounce(() => {
    const q = searchEl.value.trim();
    if (state.view === 'overview' || (state.view === 'search' && !q)) {
        if (q) go({ view: 'search', id: '', tab: '', q, tag: '', game: '', sort: '', layout: '', dir: '', type: '', genre: '', rating: '' }, state.view === 'search');
        else if (state.view === 'search') go({ view: 'overview', q: '' }, true);
        return;
    }
    if (state.view === 'learn') go({ q, id: '', tab: '', open: '' }, true);
    else if (state.view === 'game' && !state.tab && q) go({ q, tab: 'files' }, true);
    else go({ q }, true);
}, 140);
searchEl.addEventListener('input', typed);
searchEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && state.view !== 'search' && state.view !== 'overview' && e.shiftKey) go({ view: 'search', id: '', tab: '', q: searchEl.value.trim() });
    if (e.key === 'Escape') { searchEl.blur(); }
});

document.addEventListener('keydown', (e) => {
    const inField = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable;
    if (e.key === '/' && !inField) { e.preventDefault(); searchEl.focus(); searchEl.select(); return; }
    if (inField || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape' && state.open) go({ open: '' }, true);
    else if (state.open && (e.key === 'ArrowRight' || e.key === 'ArrowDown') && e.target.tagName !== 'AUDIO') { e.preventDefault(); preview.step(1); }
    else if (state.open && (e.key === 'ArrowLeft' || e.key === 'ArrowUp') && e.target.tagName !== 'AUDIO') { e.preventDefault(); preview.step(-1); }
});

// one delegated click handler for everything that opens a file
document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-anchor]');
    if (a) {
        e.preventDefault();
        const scope = a.closest('.md') || document;
        const target = scope.querySelector(`#md-${CSS.escape(a.dataset.anchor)}`) || scope.querySelector(`#md-${CSS.escape(a.dataset.anchor.toLowerCase())}`);
        target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
    }
    const p = e.target.closest('a[data-path]');
    if (p && !e.metaKey && !e.ctrlKey && !e.shiftKey) { e.preventDefault(); openFile(p.dataset.path); return; }
    const o = e.target.closest('[data-open]');
    if (o && !e.target.closest('[data-play]')) { e.preventDefault(); openFile(o.dataset.open); }
});

function openFile(path) {
    if (db.byPath.has(path)) go({ open: path }, !!state.open);
}

document.getElementById('menu-btn').addEventListener('click', () => toggleMenu());
scrim.addEventListener('click', () => toggleMenu(false));
function toggleMenu(open = !sidebar.classList.contains('open')) {
    sidebar.classList.toggle('open', open);
    scrim.hidden = !open;
    document.getElementById('menu-btn').setAttribute('aria-expanded', open);
}
sidebar.addEventListener('click', (e) => { if (e.target.closest('a')) toggleMenu(false); });

/* ── shared building blocks ──────────────────────────────── */

function resetObservers() { observers.forEach((o) => o.disconnect()); observers = []; }

/** Render items into `box` a chunk at a time as the user scrolls. */
function incremental(box, items, render, chunk = 120) {
    let i = 0;
    const sentinel = document.createElement('div');
    sentinel.className = 'more-sentinel';
    box.after(sentinel);
    const more = () => {
        const end = Math.min(items.length, i + chunk);
        let html = '';
        for (; i < end; i++) html += render(items[i], i);
        box.insertAdjacentHTML('beforeend', html);
        if (i >= items.length) { io.disconnect(); sentinel.remove(); }
        if (state.open) box.querySelectorAll(`[data-open="${CSS.escape(state.open)}"]`).forEach((el) => el.classList.add('sel'));
    };
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) more(); }, { root: mainEl, rootMargin: '900px' });
    observers.push(io);
    more();
    if (i < items.length) io.observe(sentinel);
}

function chips(name, options, current, counts, allLabel = 'All') {
    const total = counts ? Object.values(counts).reduce((a, b) => a + b, 0) : null;
    const all = `<button class="chip" data-set="${name}" data-val="" aria-pressed="${!current}">${esc(allLabel)}${total != null ? ` <span class="n">${fmtNum(total)}</span>` : ''}</button>`;
    return `<div class="chips">${all}${Object.entries(options).filter(([k]) => !counts || counts[k] || current === k).map(([k, label]) =>
        `<button class="chip" data-set="${name}" data-val="${esc(k)}" aria-pressed="${current === k}">${esc(label)}${counts ? ` <span class="n">${fmtNum(counts[k] || 0)}</span>` : ''}</button>`).join('')}</div>`;
}

function select(name, options, current, label) {
    return `<label class="label">${label ? `${esc(label)} ` : ''}<select class="select" data-set="${name}">${options.map(([v, t, group]) =>
        group ? `<optgroup label="${esc(group)}">` : v === '</optgroup>' ? '</optgroup>' : `<option value="${esc(v)}"${v === (current || '') ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
}

function seg(name, options, current) {
    return `<div class="seg" role="group">${options.map(([v, icon, title]) =>
        `<button data-set="${name}" data-val="${v}" title="${esc(title)}" aria-label="${esc(title)}" aria-pressed="${(current || options[0][0]) === v}">${icon}</button>`).join('')}</div>`;
}

/** Wire data-set controls in `root` to the hash. */
function wireControls(root) {
    root.querySelectorAll('[data-set]:not([data-wired])').forEach((el) => {
        el.dataset.wired = '1';
        if (el.tagName === 'SELECT') el.addEventListener('change', () => go({ [el.dataset.set]: el.value }, true));
        else el.addEventListener('click', () => go({ [el.dataset.set]: el.dataset.val }, true));
    });
}

function scopeOptions(files) {
    const owners = new Map();
    for (const f of files) owners.set(f.owner, (owners.get(f.owner) || 0) + 1);
    const site = [...owners.keys()].filter((o) => !db.gameById.has(o)).sort();
    const gs = db.games.filter((g) => owners.has(g.id));
    return [
        ['', 'Everything'],
        [null, null, 'Site & shared'], ...site.map((o) => [o, `${OWNERS[o] || o} (${owners.get(o)})`]), ['</optgroup>'],
        [null, null, 'Games'], ...gs.map((g) => [g.id, `${g.id.slice(5)} · ${g.title} (${owners.get(g.id)})`]), ['</optgroup>'],
    ];
}

function gameIconImg(g, size = 96) {
    return db.byPath.has(`${g.folder}/icons/icon-96.png`) ? `<img src="${esc(gameIcon(g, size))}" alt="" loading="lazy">` : `<span aria-hidden="true">${esc(g.icon)}</span>`;
}
function shotUrl(g) { return db.byPath.has(`garden/img/games/${g.id}.jpg`) ? fileUrl(`garden/img/games/${g.id}.jpg`) : ''; }
function ownerLabel(o) { const g = db.gameById.get(o); return g ? `${g.id.slice(5)} ${g.title}` : (OWNERS[o] || o); }

/* file renderers */

function thumbHtml(f) {
    const dims = f.w ? `${f.w}×${f.h}` : '';
    return `<button class="thumb" data-open="${esc(f.path)}" title="${esc(f.path)}">
        <span class="im${f.w && f.w <= 64 ? ' pixel' : ''}"><img src="${esc(fileUrl(f.path))}" alt="" loading="lazy" decoding="async"></span>
        <span class="cap"><span class="nm">${esc(f.name)}</span><span class="mt">${esc(dims)}${dims ? ' · ' : ''}${fmtBytes(f.size)}</span></span>
    </button>`;
}

function itemHtml(f, ts, opts = {}) {
    const name = f.kind === 'doc' && f.title ? f.title : f.name;
    const sub = f.kind === 'doc' && f.title ? f.path : f.dir;
    const extra = f.kind === 'image' && f.w ? `${f.w}×${f.h} · ` : '';
    const ic = f.kind === 'audio'
        ? `<span class="ic play" data-play="${esc(f.path)}" role="button" tabindex="0" aria-label="Play ${esc(f.name)}">${ICON.play}</span>`
        : f.kind === 'image' && opts.mini ? `<span class="ic"><img src="${esc(fileUrl(f.path))}" alt="" loading="lazy" style="width:30px;height:30px;object-fit:cover;border-radius:7px"></span>`
            : `<span class="ic">${kindIcon(f)}</span>`;
    return `<div class="item" data-open="${esc(f.path)}" role="button" tabindex="0">
        ${ic}
        <span class="txt"><div class="nm">${hi(name, ts)}</div><div class="pt">${hi(sub || '(repo root)', ts)}</div>${f.kind === 'audio' ? '<div class="prog"><i></i></div>' : ''}</span>
        <span class="side">${extra}${fmtBytes(f.size)}${!deployed(f.path) ? '<br>dev only' : ''}</span>
    </div>`;
}

/* inline audio player for lists */
const player = new Audio();
let playing = null;
player.addEventListener('timeupdate', () => {
    if (!playing) return;
    const bar = mainEl.querySelector(`[data-open="${CSS.escape(playing)}"] .prog i`);
    if (bar && player.duration) bar.style.width = `${(player.currentTime / player.duration) * 100}%`;
});
player.addEventListener('ended', () => setPlaying(null));
function setPlaying(path) {
    mainEl.querySelectorAll('.ic.playing').forEach((el) => { el.classList.remove('playing'); el.innerHTML = ICON.play; });
    mainEl.querySelectorAll('.prog i').forEach((el) => { el.style.width = '0'; });
    playing = path;
    if (!path) { player.pause(); return; }
    const ic = mainEl.querySelector(`[data-play="${CSS.escape(path)}"]`);
    if (ic) { ic.classList.add('playing'); ic.innerHTML = ICON.pause; }
}
mainEl.addEventListener('click', (e) => {
    const b = e.target.closest('[data-play]');
    if (!b) return;
    e.stopPropagation();
    const path = b.dataset.play;
    if (playing === path) { setPlaying(null); return; }
    document.querySelectorAll('.preview audio').forEach((a) => a.pause());
    player.src = fileUrl(path);
    player.play().then(() => setPlaying(path)).catch(() => setPlaying(null));
});
mainEl.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-open], [data-play]')) { e.preventDefault(); e.target.click(); }
});

function bars(rows, fmt = fmtNum) {
    const max = Math.max(1, ...rows.map((r) => r.value));
    return `<div class="bars">${rows.map((r) => {
        const label = r.href ? `<a class="bl" href="${r.href}" title="${esc(r.label)}">${esc(r.label)}</a>` : `<span class="bl" title="${esc(r.label)}">${esc(r.label)}</span>`;
        return `${label}<span class="bt" title="${esc(r.label)}: ${esc(fmt(r.value))}"><span class="bf" style="width:${(r.value / max) * 100}%"></span></span><span class="bv">${esc(fmt(r.value))}</span>`;
    }).join('')}</div>`;
}

function head(title, sub, actions = '') {
    return `<div class="page-head"><div><h1>${title}</h1>${sub ? `<div class="sub">${sub}</div>` : ''}</div>${actions ? `<div class="actions">${actions}</div>` : ''}</div>`;
}

/* ── main render ─────────────────────────────────────────── */

function renderMain() {
    resetObservers();
    visibleFiles = [];
    markNav();
    mainEl.scrollTop = 0;
    const page = document.createElement('div');
    page.className = 'page';
    const v = state.view;
    try {
        if (v === 'overview') viewOverview(page);
        else if (v === 'search') viewSearch(page);
        else if (v === 'games') viewGames(page);
        else if (v === 'learn') visibleFiles = renderLearn(page, db, state, { head, gameHay, gameIconImg, href });
        else if (v === 'game') viewGame(page);
        else if (v === 'releases') viewReleases(page);
        else if (v === 'status') viewStatus(page);
        else if (v === 'files') viewFiles(page);
        else if (FILE_VIEWS[v]) viewFileKind(page, v);
        else page.innerHTML = `<div class="empty">Nothing here. <a href="#/">Back to the overview</a></div>`;
    } catch (err) {
        console.error(err);
        page.innerHTML = `<div class="error"><h2>Something broke</h2><pre>${esc(err.stack || err)}</pre></div>`;
    }
    mainEl.replaceChildren(page);
    wireControls(page);
    document.title = `${{ overview: 'Overview', game: db.gameById.get(state.id)?.title }[v] || (v[0].toUpperCase() + v.slice(1))} — Navigator`;
}

/* ── overview ────────────────────────────────────────────── */

function viewOverview(page) {
    const by = {};
    const bytesBy = {};
    for (const f of db.files) { by[f.kind] = (by[f.kind] || 0) + 1; bytesBy[f.kind] = (bytesBy[f.kind] || 0) + f.size; }
    const genres = {};
    for (const g of db.games) genres[g.genre || 'none'] = (genres[g.genre || 'none'] || 0) + 1;
    const ratings = {};
    for (const g of db.games) if (g.rating) ratings[g.rating] = (ratings[g.rating] || 0) + 1;

    const tile = (k, icon, v, s, url) => `<a class="tile" href="${url}"><div class="k">${icon}${k}</div><div class="v">${v}</div><div class="s">${s}</div></a>`;
    const recent = [...db.games].filter((g) => g.updated).sort((a, b) => b.updated.localeCompare(a.updated)).slice(0, 10);
    const heavy = [...db.games].sort((a, b) => b.bytes - a.bytes).slice(0, 12);
    const keyDocs = ['README.md', 'CHANGELOG.md', 'status.md', 'TODO.md', 'future_games.md', 'CLAUDE.md', 'docs/README.md', 'dev/README.md', 'howto/howto.md', 'docs/generic/learnings.md', 'docs/common-core.md', 'lib/core/README.md']
        .filter((p) => db.byPath.has(p));

    page.innerHTML = `
        ${head('Overview', `${fmtNum(db.games.length)} games · ${fmtNum(db.files.length)} files · ${fmtBytes(db.index.bytes)}`)}
        <div class="tiles">
            ${tile('Games', ICON.games, fmtNum(db.games.length), `${Object.keys(genres).length} genres`, link('games'))}
            ${tile('Art', ICON.image, fmtNum(by.image), fmtBytes(bytesBy.image), link('art'))}
            ${tile('Audio', ICON.audio, fmtNum(by.audio), fmtBytes(bytesBy.audio), link('audio'))}
            ${tile('3D Models', ICON.model, fmtNum(by.model), fmtBytes(bytesBy.model), link('models'))}
            ${tile('Docs', ICON.doc, fmtNum(by.doc), `${fmtNum(count('doc', 'readme'))} READMEs`, link('docs'))}
            ${tile('Release notes', ICON.release, '<span data-rel>…</span>', 'CHANGELOG.md entries', link('releases'))}
            ${tile('Code & data', ICON.code, fmtNum((by.code || 0) + (by.data || 0)), fmtBytes((bytesBy.code || 0) + (bytesBy.data || 0)), link('code'))}
            ${tile('Builds', ICON.build, fmtNum(by.build || 0), fmtBytes(bytesBy.build || 0), link('builds'))}
        </div>
        <div class="grid-2">
            <section class="card"><h2>${ICON.release}Recently updated<a class="more" href="${link('games', { sort: 'updated' })}">All by date →</a></h2>
                <ul class="rows">${recent.map((g) => `<li>${gameIconImg(g)}<a class="grow" href="#/game/${g.id}">${esc(g.title)}</a><span class="badge v">v${esc(g.version)}</span><span class="meta" title="${esc(fmtDate(g.updated))}">${esc(ago(g.updated))}</span></li>`).join('')}</ul>
            </section>
            <section class="card"><h2>${ICON.release}Latest release notes<a class="more" href="${link('releases')}">All →</a></h2>
                <ul class="rows" data-latest><li class="label">Reading CHANGELOG.md…</li></ul>
            </section>
            <section class="card"><h2>${ICON.data}Storage by kind</h2>
                ${bars(Object.entries(bytesBy).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: KINDS[k].label, value: v, href: FILE_VIEW_FOR[k] ? link(FILE_VIEW_FOR[k]) : null })), fmtBytes)}
            </section>
            <section class="card"><h2>${ICON.games}Heaviest games<a class="more" href="${link('games', { sort: 'size', layout: 'table' })}">Table →</a></h2>
                ${bars(heavy.map((g) => ({ label: `${g.id.slice(5)} ${g.title}`, value: g.bytes, href: `#/game/${g.id}` })), fmtBytes)}
            </section>
            <section class="card"><h2>${ICON.status}Completion (status.md)<a class="more" href="${link('status')}">Table →</a></h2>
                ${bars(Object.entries(ratings).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: k, value: v, href: link('status', { rating: k }) })))}
            </section>
            <section class="card"><h2>${ICON.games}Games by genre</h2>
                ${bars(Object.entries(genres).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: k, value: v, href: link('games', { genre: k }) })))}
            </section>
            <section class="card"><h2>${ICON.readme}Start here</h2>
                <ul class="rows">${keyDocs.map((p) => { const f = db.byPath.get(p); return `<li><span class="ic" style="color:var(--text-3)">${kindIcon(f)}</span><a class="grow" href="${withOpen(p)}" data-path="${esc(p)}">${esc(f.title || p)}</a><span class="meta">${esc(p)}</span></li>`; }).join('')}</ul>
            </section>
            <section class="card"><h2>${ICON.files}Site & shared</h2>
                ${bars([...db.owners.values()].sort((a, b) => b.bytes - a.bytes).slice(0, 10).map((o) => ({ label: OWNERS[o.id] || o.id, value: o.bytes, href: link('files', { dir: o.id === 'repo' ? '' : o.id }) })), fmtBytes)}
            </section>
        </div>`;

    loadChangelog(db).then((entries) => {
        const rel = page.querySelector('[data-rel]');
        if (rel) rel.textContent = fmtNum(entries.length);
        const ul = page.querySelector('[data-latest]');
        if (!ul) return;
        ul.innerHTML = entries.slice(0, 10).map((e) => {
            const g = db.gameById.get(e.games[0]);
            return `<li><span class="badge">${esc(e.type || e.release)}</span><a class="grow" href="${link('releases', { q: e.title })}" title="${esc(e.title)}">${esc(e.title)}</a>${e.version ? `<span class="badge v">v${esc(e.version)}</span>` : ''}${g ? `<a class="meta" href="#/game/${g.id}">${g.id}</a>` : ''}</li>`;
        }).join('') || '<li class="label">No entries.</li>';
    });
}

/* ── search everything ───────────────────────────────────── */

function gameHay(g) {
    return g.lower || (g.lower = `${g.id} ${g.title} ${g.description} ${g.genre || ''} ${(g.tags || []).map((t) => t.label).join(' ')} ${g.rating}`.toLowerCase());
}

function viewSearch(page) {
    const q = state.q || '';
    const ts = terms(q);
    if (!ts.length) { page.innerHTML = `${head('Search')}<div class="empty">Type to search games, art, audio, models, docs and release notes.</div>`; return; }
    const gs = db.games.filter((g) => matches(gameHay(g), ts));
    const fs = db.files.filter((f) => matches(f.lower, ts));
    const groups = [
        ['doc', 'Docs', 'docs'], ['image', 'Art', 'art'], ['audio', 'Audio', 'audio'], ['model', '3D Models', 'models'],
        ['build', 'Builds', 'builds'], ['code', 'Code', 'code'], ['data', 'Data', 'code'],
    ];
    let html = head(`Search: “${esc(q)}”`, `${fmtNum(gs.length)} games · ${fmtNum(fs.length)} files`);
    html += '<div class="results">';
    if (gs.length) {
        html += `<h2>Games <span class="n">${gs.length}</span><a href="${link('games', { q })}">See all →</a></h2><div class="games">${gs.slice(0, 8).map((g) => gameCard(g, ts)).join('')}</div>`;
    }
    html += '<div data-rel></div>';
    for (const [kind, label, view] of groups) {
        const list = fs.filter((f) => f.kind === kind);
        if (!list.length) continue;
        const shown = kind === 'image' ? `<div class="thumbs">${list.slice(0, 12).map(thumbHtml).join('')}</div>` : `<div class="list">${list.slice(0, 8).map((f) => itemHtml(f, ts)).join('')}</div>`;
        html += `<h2>${label} <span class="n">${fmtNum(list.length)}</span><a href="${link(view, { q })}">See all →</a></h2>${shown}`;
        visibleFiles.push(...list.slice(0, kind === 'image' ? 12 : 8));
    }
    if (!gs.length && !fs.length) html += '<div class="empty" data-none>No games or files match.</div>';
    page.innerHTML = html + '</div>';
    loadChangelog(db).then((entries) => {
        const box = page.querySelector('[data-rel]');
        if (!box) return;
        const hits = entries.filter((e) => matches(e.lower, ts));
        if (!hits.length) return;
        page.querySelector('[data-none]')?.remove();
        box.innerHTML = `<h2>Release notes <span class="n">${fmtNum(hits.length)}</span><a href="${link('releases', { q })}">See all →</a></h2><div class="feed">${hits.slice(0, 4).map((e) => entryHtml(e, ts)).join('')}</div>`;
        wireEntries(box);
    });
}

/* ── games ───────────────────────────────────────────────── */

const GAME_SORTS = [
    ['new', 'Newest first'], ['old', 'Oldest first'], ['title', 'Title'], ['updated', 'Recently updated'],
    ['size', 'Largest'], ['files', 'Most files'], ['art', 'Most art'], ['audio', 'Most audio'], ['models', 'Most models'], ['docs', 'Most docs'],
];
function sortGames(list, sort) {
    const c = (g, k) => g.counts[k] || 0;
    const fns = {
        new: (a, b) => b.num - a.num, old: (a, b) => a.num - b.num, title: (a, b) => a.title.localeCompare(b.title),
        updated: (a, b) => (b.updated || '').localeCompare(a.updated || ''), size: (a, b) => b.bytes - a.bytes, files: (a, b) => b.files - a.files,
        art: (a, b) => c(b, 'image') - c(a, 'image'), audio: (a, b) => c(b, 'audio') - c(a, 'audio'), models: (a, b) => c(b, 'model') - c(a, 'model'),
        docs: (a, b) => c(b, 'doc') - c(a, 'doc'), version: (a, b) => b.version.localeCompare(a.version, undefined, { numeric: true }),
        genre: (a, b) => (a.genre || '').localeCompare(b.genre || '') || b.num - a.num, rating: (a, b) => a.rating.localeCompare(b.rating) || b.num - a.num,
    };
    return [...list].sort(fns[sort] || fns.new);
}

function gameCard(g, ts) {
    const shot = shotUrl(g);
    const c = (k) => fmtNum(g.counts[k] || 0);
    return `<a class="game" href="#/game/${g.id}">
        <div class="shot">${shot ? `<img src="${esc(shot)}" alt="" loading="lazy">` : ''}<span class="num">${g.id}</span></div>
        <div class="body">
            <div class="t">${gameIconImg(g)}<span>${hi(g.title, ts)}</span></div>
            <div class="badges"><span class="badge v">v${esc(g.version)}</span>${g.genre ? `<span class="badge">${esc(g.genre)}</span>` : ''}${g.rating ? `<span class="badge ${ratingClass(g.rating)}">${esc(g.rating)}</span>` : ''}</div>
            <div class="facts"><span><b>${c('image')}</b> art</span><span><b>${c('audio')}</b> audio</span><span><b>${c('model')}</b> models</span><span><b>${c('doc')}</b> docs</span><span><b>${fmtBytes(g.bytes)}</b></span></div>
        </div>
    </a>`;
}

function viewGames(page) {
    const ts = terms(state.q);
    const searched = db.games.filter((g) => matches(gameHay(g), ts));
    const genreCounts = {};
    for (const g of searched) genreCounts[g.genre || 'none'] = (genreCounts[g.genre || 'none'] || 0) + 1;
    const list = sortGames(searched.filter((g) => !state.genre || (g.genre || 'none') === state.genre), state.sort);
    const table = state.layout === 'table';
    const genreNames = Object.fromEntries(Object.keys(genreCounts).sort().map((k) => [k, k[0].toUpperCase() + k.slice(1)]));
    page.innerHTML = `
        ${head('Games', `${fmtNum(list.length)} of ${fmtNum(db.games.length)}${ts.length ? ` matching “${esc(state.q)}”` : ''}`,
            `${select('sort', GAME_SORTS, state.sort || 'new', 'Sort')}${seg('layout', [['grid', ICON.grid, 'Cards'], ['table', ICON.list, 'Table']], state.layout)}`)}
        <div class="filters">${chips('genre', genreNames, state.genre, genreCounts)}</div>
        ${list.length ? (table ? gamesTable(list, ts) : '<div class="games" data-box></div>') : '<div class="empty">No games match.</div>'}`;
    if (!table && list.length) incremental(page.querySelector('[data-box]'), list, (g) => gameCard(g, ts), 48);
    page.querySelectorAll('th button[data-sort]').forEach((b) => b.addEventListener('click', () => go({ sort: b.dataset.sort }, true)));
}

function gamesTable(list, ts) {
    const th = (label, key, num) => `<th${num ? ' style="text-align:right"' : ''}><button data-sort="${key}">${label}${state.sort === key ? ' ↓' : ''}</button></th>`;
    const c = (g, k) => fmtNum(g.counts[k] || 0);
    return `<div class="table-wrap"><table class="data"><thead><tr>
        ${th('#', 'new')}${th('Game', 'title')}${th('Version', 'version')}${th('Genre', 'genre')}${th('Status', 'rating')}
        ${th('Files', 'files', 1)}${th('Size', 'size', 1)}${th('Art', 'art', 1)}${th('Audio', 'audio', 1)}${th('Models', 'models', 1)}${th('Docs', 'docs', 1)}${th('Updated', 'updated')}
    </tr></thead><tbody>${list.map((g) => `<tr>
        <td class="num">${g.id.slice(5)}</td>
        <td><a href="#/game/${g.id}">${esc(g.icon)} ${hi(g.title, ts)}</a></td>
        <td class="num" style="text-align:left">${esc(g.version)}</td>
        <td>${esc(g.genre || '')}</td>
        <td>${g.rating ? `<span class="badge ${ratingClass(g.rating)}">${esc(g.rating)}</span>` : ''}</td>
        <td class="num">${fmtNum(g.files)}</td><td class="num">${fmtBytes(g.bytes)}</td>
        <td class="num">${c(g, 'image')}</td><td class="num">${c(g, 'audio')}</td><td class="num">${c(g, 'model')}</td><td class="num">${c(g, 'doc')}</td>
        <td class="num" style="text-align:left" title="${esc(fmtDate(g.updated))}">${esc(ago(g.updated))}</td>
    </tr>`).join('')}</tbody></table></div>`;
}

/* ── one game ────────────────────────────────────────────── */

const GAME_TABS = [
    ['', 'Overview', null], ['art', 'Art', (f) => f.kind === 'image'], ['audio', 'Audio', (f) => f.kind === 'audio'],
    ['models', 'Models', (f) => f.kind === 'model'], ['docs', 'Docs', (f) => f.kind === 'doc'],
    ['code', 'Code & data', (f) => f.kind === 'code' || f.kind === 'data'], ['releases', 'Releases', null], ['files', 'All files', () => true],
];

function viewGame(page) {
    const g = db.gameById.get(state.id);
    if (!g) { page.innerHTML = `<div class="empty">No game called ${esc(state.id)}. <a href="${link('games')}">All games</a></div>`; return; }
    const mine = db.files.filter((f) => f.owner === g.id);
    const shot = shotUrl(g);
    const idx = db.games.indexOf(g);
    const prev = db.games[idx - 1];
    const next = db.games[idx + 1];
    const tab = state.tab || '';
    const tabCount = (fn) => (fn ? mine.filter(fn).length : null);

    page.innerHTML = `
        <div class="hero">
            <div class="shot">${shot ? `<img src="${esc(shot)}" alt="${esc(g.title)} screenshot" data-open="garden/img/games/${g.id}.jpg" style="cursor:zoom-in">` : ''}</div>
            <div>
                <h1>${gameIconImg(g, 192)}${esc(g.title)}</h1>
                <div class="id">${g.id} · v${esc(g.version)}${g.genre ? ` · ${esc(g.genre)}` : ''}${g.added ? ` · added ${esc(fmtDate(g.added))}` : ''}${g.updated ? ` · updated ${esc(fmtDate(g.updated))} (${esc(ago(g.updated))})` : ''}</div>
                <div class="badges">${g.rating ? `<span class="badge ${ratingClass(g.rating)}">${esc(g.rating)}</span>` : ''}${(g.tags || []).map((t) => `<span class="badge">${esc(t.emoji)} ${esc(t.label)}</span>`).join('')}</div>
                <p class="desc">${esc(g.description)}</p>
                <div class="links">
                    <a class="btn primary" href="${esc(fileUrl(`${g.folder}/index.html`).replace(/index\.html$/, ''))}" target="_blank" rel="noopener">${ICON.play}Play</a>
                    <a class="btn" href="#/learn/${g.id}">${ICON.guide}Learn</a>
                    <a class="btn" href="${esc(githubUrl(g.folder, true))}" target="_blank" rel="noopener">${ICON.github}Folder on GitHub</a>
                    <a class="btn" href="${link('files', { dir: g.folder })}">${ICON.files}File tree</a>
                    ${prev ? `<a class="btn" href="#/game/${prev.id}" title="${esc(prev.title)}">← ${prev.id.slice(5)}</a>` : ''}
                    ${next ? `<a class="btn" href="#/game/${next.id}" title="${esc(next.title)}">${next.id.slice(5)} →</a>` : ''}
                </div>
            </div>
        </div>
        <nav class="tabs" aria-label="Game sections">${GAME_TABS.map(([k, label, fn]) => {
            const n = k === 'releases' ? '<span class="n" data-relcount></span>' : fn ? `<span class="n">${fmtNum(tabCount(fn))}</span>` : '';
            return `<a href="${href({ view: 'game', id: g.id, tab: k })}"${tab === k ? ' aria-current="page"' : ''}>${label}${n}</a>`;
        }).join('')}</nav>
        <div data-tab></div>`;
    const box = page.querySelector('[data-tab]');
    loadChangelog(db).then((entries) => {
        const el = page.querySelector('[data-relcount]');
        if (el) el.textContent = fmtNum(entries.filter((e) => e.games.includes(g.id)).length);
    });

    if (tab === '') return gameOverview(box, g, mine);
    if (tab === 'releases') return releaseFeed(box, { game: g.id });
    const t = GAME_TABS.find(([k]) => k === tab);
    if (!t) { box.innerHTML = '<div class="empty">No such tab.</div>'; return; }
    const kindView = { art: 'art', audio: 'audio', models: 'models', docs: 'docs', code: 'code', files: 'all' }[tab];
    fileListing(box, kindView, mine.filter(t[2]), { scoped: true });
}

function gameOverview(box, g, mine) {
    const by = {};
    const bytesBy = {};
    for (const f of mine) { by[f.kind] = (by[f.kind] || 0) + 1; bytesBy[f.kind] = (bytesBy[f.kind] || 0) + f.size; }
    const order = { readme: 0, plan: 1, changelog: 2, guide: 3, notes: 4, prompts: 5, blog: 6 };
    const docs = mine.filter((f) => f.kind === 'doc').sort((a, b) => (order[a.tag] - order[b.tag]) || a.path.length - b.path.length).slice(0, 12);
    const builds = mine.filter((f) => f.kind === 'build');
    const avatar = db.byPath.has(`${g.id}/avatar/avatar.json`);
    const art = mine.filter((f) => f.kind === 'image' && f.tag !== 'icon' && f.tag !== 'dev').sort((a, b) => b.size - a.size).slice(0, 8);
    const tile = (k, icon, v, s, tab) => `<a class="tile" href="${href({ view: 'game', id: g.id, tab })}"><div class="k">${icon}${k}</div><div class="v">${v}</div><div class="s">${s}</div></a>`;
    box.innerHTML = `
        <div class="tiles">
            ${tile('Files', ICON.files, fmtNum(g.files), fmtBytes(g.bytes), 'files')}
            ${tile('Art', ICON.image, fmtNum(by.image || 0), fmtBytes(bytesBy.image || 0), 'art')}
            ${tile('Audio', ICON.audio, fmtNum(by.audio || 0), fmtBytes(bytesBy.audio || 0), 'audio')}
            ${tile('Models', ICON.model, fmtNum(by.model || 0), fmtBytes(bytesBy.model || 0), 'models')}
            ${tile('Docs', ICON.doc, fmtNum(by.doc || 0), fmtBytes(bytesBy.doc || 0), 'docs')}
            ${tile('Code & data', ICON.code, fmtNum((by.code || 0) + (by.data || 0)), fmtBytes((bytesBy.code || 0) + (bytesBy.data || 0)), 'code')}
        </div>
        <div class="grid-2">
            ${g.rating || g.notes ? `<section class="card"><h2>${ICON.status}Status <span class="badge ${ratingClass(g.rating)}">${esc(g.rating)}</span><a class="more" href="${link('status', { q: g.id })}">status.md →</a></h2>
                <div class="md">${renderMarkdown(g.notes || '', { link: linkFor, asset: fileUrl })}</div></section>` : ''}
            <section class="card"><h2>${ICON.readme}Docs<a class="more" href="${href({ view: 'game', id: g.id, tab: 'docs' })}">All →</a></h2>
                ${docs.length ? `<ul class="rows">${docs.map((f) => `<li><span class="ic" style="color:var(--text-3)">${kindIcon(f)}</span><a class="grow" href="${withOpen(f.path)}" data-path="${esc(f.path)}">${esc(f.title || f.name)}</a><span class="meta">${esc(f.path.slice(g.id.length + 1))}</span></li>`).join('')}</ul>` : '<p class="label">No Markdown docs in this folder. See its release notes.</p>'}
                ${builds.length ? `<h2 style="margin-top:14px">${ICON.build}Builds</h2><ul class="rows">${builds.map((f) => `<li><a class="grow" href="${withOpen(f.path)}" data-path="${esc(f.path)}">${esc(f.name)}</a><span class="meta">${fmtBytes(f.size)}</span></li>`).join('')}</ul>` : ''}
            </section>
            ${avatar ? `<section class="card" data-avatar><h2>${ICON.games}Pocket Garden character</h2><p class="label">Loading…</p></section>` : ''}
            <section class="card"><h2>${ICON.data}Storage by kind</h2>
                ${bars(Object.entries(bytesBy).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: `${KINDS[k].label} (${fmtNum(by[k])})`, value: v })), fmtBytes)}
            </section>
            <section class="card"><h2>${ICON.release}Release notes<a class="more" href="${href({ view: 'game', id: g.id, tab: 'releases' })}">All →</a></h2><div class="feed" data-rel><p class="label">Reading CHANGELOG.md…</p></div></section>
        </div>
        ${art.length ? `<div class="results"><h2>Largest art <a href="${href({ view: 'game', id: g.id, tab: 'art' })}">All art →</a></h2></div><div class="thumbs">${art.map(thumbHtml).join('')}</div>` : ''}`;
    visibleFiles = [...docs, ...art];

    if (avatar) {
        fetch(fileUrl(`${g.id}/avatar/avatar.json`)).then((r) => r.json()).then((a) => {
            const card = box.querySelector('[data-avatar]');
            if (!card) return;
            const pic = db.byPath.has(`${g.id}/avatar/avatar.webp`) ? `${g.id}/avatar/avatar.webp` : null;
            const sprite = db.byPath.has(`${g.id}/avatar/sprite.png`) ? `${g.id}/avatar/sprite.png` : null;
            card.innerHTML = `<h2>${ICON.games}Pocket Garden character<a class="more" href="${withOpen(`${g.id}/avatar/avatar.json`)}" data-path="${g.id}/avatar/avatar.json">avatar.json →</a></h2>
                <div class="avatar">${pic ? `<img src="${esc(fileUrl(pic))}" alt="" data-open="${pic}" style="cursor:zoom-in">` : ''}
                <div><strong>${esc(a.emoji || '')} ${esc(a.name || '')}</strong><div class="label">${esc(a.role || '')}</div></div></div>
                <p style="color:var(--text-2)">${esc(a.bio || '')}</p>
                ${sprite ? `<a href="${withOpen(sprite)}" data-path="${sprite}">Lounge sprite sheet</a>` : ''}`;
        }).catch(() => { box.querySelector('[data-avatar]')?.remove(); });
    }
    loadChangelog(db).then((entries) => {
        const el = box.querySelector('[data-rel]');
        if (!el) return;
        const mineE = entries.filter((e) => e.games.includes(g.id)).slice(0, 4);
        el.innerHTML = mineE.length ? mineE.map((e) => entryHtml(e, [], true)).join('') : '<p class="label">No CHANGELOG.md entries mention this game.</p>';
        wireEntries(el);
    });
}

/* ── file kind views (art, audio, models, docs, code, builds) ── */

const FILE_VIEWS = {
    art: { title: 'Art', kinds: ['image'], tags: IMAGE_TAGS, sub: 'Pictures: painted art, portraits, sprite sheets, textures, icons, avatars and screenshots' },
    audio: { title: 'Audio', kinds: ['audio'], tags: AUDIO_TAGS, sub: 'Music, sound effects and voice lines' },
    models: { title: '3D Models', kinds: ['model'], tags: null, sub: 'glTF / GLB models, viewable in three.js' },
    docs: { title: 'Docs', kinds: ['doc'], tags: DOC_TAGS, sub: 'READMEs, design plans, guides, API notes, changelogs and the blog' },
    code: { title: 'Code & data', kinds: ['code', 'data'], tags: { ...CODE_TAGS, data: 'Data & config' }, sub: 'Source, shaders, scripts, JSON and config' },
    builds: { title: 'Builds', kinds: ['build'], tags: null, sub: 'Packaged zips (itch.io exports and the like)' },
    all: { title: 'Files', kinds: null, tags: KINDS, sub: '' },
};
const FILE_VIEW_FOR = { image: 'art', audio: 'audio', model: 'models', doc: 'docs', code: 'code', data: 'code', build: 'builds' };

function viewFileKind(page, view) {
    const cfg = FILE_VIEWS[view];
    const files = db.files.filter((f) => cfg.kinds.includes(f.kind));
    fileListing(page, view, files, { title: cfg.title, sub: cfg.sub });
}

const FILE_SORTS = [['', 'Path'], ['name', 'File name'], ['size', 'Largest'], ['small', 'Smallest']];

function fileListing(box, view, files, opts = {}) {
    const cfg = FILE_VIEWS[view];
    const ts = terms(state.q);
    const scoped = opts.scoped ? files : files.filter((f) => !state.game || f.owner === state.game);
    const searched = scoped.filter((f) => matches(f.lower, ts));
    const tagOf = (f) => (view === 'all' ? f.kind : f.tag);
    const tagCounts = {};
    if (cfg.tags) for (const f of searched) tagCounts[tagOf(f)] = (tagCounts[tagOf(f)] || 0) + 1;
    let list = searched.filter((f) => !state.tag || tagOf(f) === state.tag);
    const sort = state.sort || '';
    if (sort === 'name') list = [...list].sort((a, b) => a.name.localeCompare(b.name));
    else if (sort === 'size') list = [...list].sort((a, b) => b.size - a.size);
    else if (sort === 'small') list = [...list].sort((a, b) => a.size - b.size);
    else if (sort === 'pixels') list = [...list].sort((a, b) => (b.w * b.h || 0) - (a.w * a.h || 0));
    visibleFiles = list;

    const bytes = list.reduce((n, f) => n + f.size, 0);
    const isArt = view === 'art' || (view === 'all' && state.tag === 'image');
    const grid = isArt && state.layout !== 'list';
    const sorts = isArt ? [...FILE_SORTS, ['pixels', 'Most pixels']] : FILE_SORTS;
    const tagLabels = view === 'all' ? Object.fromEntries(Object.entries(KINDS).map(([k, v]) => [k, v.label])) : cfg.tags;
    const controls = `${opts.scoped ? '' : select('game', scopeOptions(files), state.game, 'In')}${select('sort', sorts, sort, 'Sort')}${isArt ? seg('layout', [['grid', ICON.grid, 'Thumbnails'], ['list', ICON.list, 'List']], state.layout) : ''}`;
    const scopeNote = state.game && !opts.scoped ? ` in ${esc(ownerLabel(state.game))}` : '';
    const summary = `${fmtNum(list.length)} ${list.length === 1 ? 'file' : 'files'} · ${fmtBytes(bytes)}${scopeNote}${ts.length ? ` matching “${esc(state.q)}”` : ''}`;

    box.innerHTML = `
        ${opts.title ? head(esc(opts.title), `${esc(opts.sub || '')}<br>${summary}`, controls) : `<div class="filters"><span class="label">${summary}</span><span style="flex:1"></span>${controls}</div>`}
        ${tagLabels ? `<div class="filters">${chips('tag', tagLabels, state.tag, tagCounts)}</div>` : ''}
        ${list.length ? `<div class="${grid ? 'thumbs' : 'list'}" data-box></div>` : '<div class="empty">No files match.</div>'}`;
    wireControls(box);
    if (list.length) incremental(box.querySelector('[data-box]'), list, grid ? thumbHtml : (f) => itemHtml(f, ts, { mini: isArt }), grid ? 96 : 150);
}

/* ── releases (CHANGELOG.md) ─────────────────────────────── */

function entryHtml(e, ts, compact = false) {
    const gs = e.games.map((id) => db.gameById.get(id)).filter(Boolean);
    const body = renderMarkdown(e.md, { link: linkFor, asset: fileUrl });
    const long = e.md.length > 700;
    return `<article class="entry${long ? ' clamp' : ''}">
        <div class="entry-head">
            <span class="type ${esc(e.type)}">${esc(e.type || 'note')}</span>
            <span>${esc(e.release)}${e.date ? ` · ${esc(e.date)}` : ''}</span>
            ${e.version ? `<span class="badge v">v${esc(e.version)}</span>` : ''}
            ${compact ? '' : gs.slice(0, 6).map((g) => `<a class="badge" href="#/game/${g.id}">${esc(g.icon)} ${esc(g.title)}</a>`).join('')}
            ${e.area ? `<span class="badge">${esc(OWNERS[e.area] || e.area)}</span>` : ''}
        </div>
        <div class="md">${ts.length ? hiHtml(body, ts) : body}</div>
        ${long ? '<button class="expand">Show more</button>' : ''}
    </article>`;
}

/** Highlight terms in already-built HTML (text nodes only). */
function hiHtml(html, ts) {
    return html.replace(/(<[^>]*>)|([^<]+)/g, (m, tag, txt) => {
        if (tag) return tag;
        let out = txt;
        for (const t of ts) {
            if (t.length < 2) continue;
            out = out.replace(new RegExp(`(${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/&/g, '&amp;').replace(/</g, '&lt;')})`, 'gi'), '<mark>$1</mark>');
        }
        return out;
    });
}

function wireEntries(root) {
    root.querySelectorAll('.entry .expand').forEach((b) => b.addEventListener('click', () => {
        const art = b.closest('.entry');
        const open = art.classList.toggle('clamp');
        b.textContent = open ? 'Show more' : 'Show less';
    }));
}

function viewReleases(page) {
    page.innerHTML = head('Releases', 'Every entry in CHANGELOG.md, one per bullet, newest first', '') + '<div data-feed></div>';
    releaseFeed(page.querySelector('[data-feed]'), {});
}

function releaseFeed(box, opts) {
    box.innerHTML = '<p class="label">Reading CHANGELOG.md…</p>';
    const myKey = mainKey;
    loadChangelog(db).then((entries) => {
        if (myKey !== mainKey) return;
        const ts = terms(state.q);
        const scope = opts.game || state.game;
        const inScope = entries.filter((e) => !scope || e.games.includes(scope) || e.area === scope);
        const searched = inScope.filter((e) => matches(e.lower, ts));
        const typeCounts = {};
        for (const e of searched) typeCounts[e.type || 'note'] = (typeCounts[e.type || 'note'] || 0) + 1;
        const list = searched.filter((e) => !state.type || (e.type || 'note') === state.type);
        const typeNames = Object.fromEntries(Object.keys(typeCounts).map((k) => [k, k[0].toUpperCase() + k.slice(1)]));
        const scopeOpts = [['', 'Everything'], ['garden', 'The Garden'], ['console', 'Pocket Garden'], [null, null, 'Games'],
            ...db.games.map((g) => [g.id, `${g.id.slice(5)} · ${g.title}`]), ['</optgroup>']];
        const g = opts.game ? db.gameById.get(opts.game) : null;
        const timeline = g && g.added ? `<p class="label">Added ${esc(fmtDate(g.added))} · version ${esc(g.version)} since ${esc(fmtDate(g.updated))} (from js/updates.json)</p>` : '';
        box.innerHTML = `
            ${timeline}
            <div class="filters">${chips('type', typeNames, state.type, typeCounts)}<span style="flex:1"></span>
                ${opts.game ? '' : select('game', scopeOpts, state.game, 'In')}
                <span class="label">${fmtNum(list.length)} entries</span></div>
            ${list.length ? '<div class="feed" data-box></div>' : '<div class="empty">No release notes match.</div>'}`;
        wireControls(box);
        if (list.length) {
            const feed = box.querySelector('[data-box]');
            incremental(feed, list, (e) => entryHtml(e, ts, !!opts.game), 25);
            new MutationObserver(() => wireEntries(feed)).observe(feed, { childList: true });
            wireEntries(feed);
        }
    });
}

/* ── status.md ───────────────────────────────────────────── */

function viewStatus(page) {
    const ts = terms(state.q);
    const rated = db.games.filter((g) => g.rating);
    const searched = rated.filter((g) => matches(`${gameHay(g)} ${g.notes.toLowerCase()}`, ts));
    const counts = {};
    for (const g of searched) counts[g.rating] = (counts[g.rating] || 0) + 1;
    const list = sortGames(searched.filter((g) => !state.rating || g.rating === state.rating), state.sort || 'old');
    const names = Object.fromEntries(Object.keys(counts).sort().map((k) => [k, k]));
    page.innerHTML = `
        ${head('Status', `The completion audit in <a href="${withOpen('status.md')}" data-path="status.md">status.md</a> · ${fmtNum(list.length)} games`,
            select('sort', [['old', 'Game number'], ['new', 'Newest first'], ['rating', 'Rating'], ['updated', 'Recently updated']], state.sort || 'old', 'Sort'))}
        <div class="filters">${chips('rating', names, state.rating, counts)}</div>
        ${list.length ? `<div class="table-wrap"><table class="data"><thead><tr><th>#</th><th>Game</th><th>Rating</th><th>Version</th><th>Notes</th></tr></thead><tbody>
        ${list.map((g) => `<tr><td class="num">${g.id.slice(5)}</td><td style="white-space:nowrap"><a href="#/game/${g.id}">${esc(g.icon)} ${hi(g.title, ts)}</a></td>
            <td><span class="badge ${ratingClass(g.rating)}">${esc(g.rating)}</span></td><td class="num" style="text-align:left">${esc(g.version)}</td>
            <td class="notes md">${hiHtml(renderMarkdown(g.notes, { link: linkFor, asset: fileUrl }).replace(/^<p>|<\/p>\n?$/g, ''), ts)}</td></tr>`).join('')}
        </tbody></table></div>` : '<div class="empty">No games match.</div>'}`;
}

/* ── file tree ───────────────────────────────────────────── */

let tree = null;
function buildTree() {
    tree = new Map();
    const node = (d) => {
        let n = tree.get(d);
        if (!n) { n = { dirs: new Set(), files: [], count: 0, bytes: 0 }; tree.set(d, n); }
        return n;
    };
    for (const f of db.files) {
        node(f.dir).files.push(f);
        let d = f.dir;
        for (;;) {
            const n = node(d);
            n.count++; n.bytes += f.size;
            if (!d) break;
            const parent = d.includes('/') ? d.slice(0, d.lastIndexOf('/')) : '';
            node(parent).dirs.add(d);
            d = parent;
        }
    }
    for (const c of db.index.collapsed || []) {
        const parent = c.path.slice(0, c.path.lastIndexOf('/'));
        node(parent).dirs.add(c.path);
        const n = node(c.path);
        n.collapsed = c;
        n.count += c.files; n.bytes += c.bytes;
        let d = parent;
        for (;;) { const p = node(d); p.count += c.files; p.bytes += c.bytes; if (!d) break; d = d.includes('/') ? d.slice(0, d.lastIndexOf('/')) : ''; }
    }
}

function treeChildren(dir) {
    const n = tree.get(dir);
    if (!n) return '';
    if (n.collapsed) return `<ul><li class="label" style="padding:4px 10px 4px 27px">${fmtNum(n.collapsed.files)} vendored files, not indexed. <a href="${esc(githubUrl(dir, true))}" target="_blank" rel="noopener">Browse on GitHub</a></li></ul>`;
    const dirs = [...n.dirs].sort((a, b) => a.localeCompare(b));
    return `<ul>${dirs.map((d) => {
        const c = tree.get(d);
        const name = d.slice(d.lastIndexOf('/') + 1);
        const g = db.gameById.get(d);
        return `<li><details data-dir="${esc(d)}"><summary class="dir">${ICON.folder}<span class="nm">${esc(name)}${g ? ` <span class="label">${esc(g.icon)} ${esc(g.title)}</span>` : ''}</span><span class="sz">${fmtNum(c.count)} · ${fmtBytes(c.bytes)}</span></summary></details></li>`;
    }).join('')}${n.files.map((f) => `<li><button class="leaf" data-open="${esc(f.path)}">${kindIcon(f)}<span class="nm">${esc(f.name)}</span><span class="sz">${fmtBytes(f.size)}</span></button></li>`).join('')}</ul>`;
}

function viewFiles(page) {
    if (!tree) buildTree();
    const ts = terms(state.q);
    const dir = (state.dir || '').replace(/\/$/, '');
    if (ts.length) {
        const files = db.files.filter((f) => !dir || f.path.startsWith(`${dir}/`));
        fileListing(page, 'all', files, { title: 'Files', sub: `Paths matching “${esc(state.q)}”${dir ? ` under ${esc(dir)}/` : ''}`, scoped: true });
        return;
    }
    const n = tree.get(dir);
    if (!n) { page.innerHTML = `<div class="empty">No folder ${esc(dir)}. <a href="${link('files')}">Repo root</a></div>`; return; }
    const parts = dir ? dir.split('/') : [];
    const crumbs = [`<a href="${link('files')}">repo</a>`, ...parts.map((p, i) => `<a href="${link('files', { dir: parts.slice(0, i + 1).join('/') })}">${esc(p)}</a>`)].join(' / ');
    const g = db.gameById.get(parts[0]);
    page.innerHTML = `
        ${head(`<span style="font-family:var(--mono);font-size:17px">${crumbs}</span>`, `${fmtNum(n.count)} files · ${fmtBytes(n.bytes)}`,
            `${g ? `<a class="btn" href="#/game/${g.id}">${esc(g.icon)} ${esc(g.title)}</a>` : ''}<a class="btn" href="${esc(githubUrl(dir, true))}" target="_blank" rel="noopener">${ICON.github}GitHub</a>`)}
        <div class="tree">${treeChildren(dir)}</div>`;
    const t = page.querySelector('.tree');
    t.addEventListener('toggle', (e) => {
        const d = e.target;
        if (d.tagName === 'DETAILS' && d.open && !d.dataset.loaded) {
            d.dataset.loaded = '1';
            d.insertAdjacentHTML('beforeend', treeChildren(d.dataset.dir));
        }
        visibleFiles = [...t.querySelectorAll('.leaf')].map((b) => db.byPath.get(b.dataset.open));
        preview.setList(visibleFiles);
    }, true);
    visibleFiles = n.files;
}

/* ── boot ────────────────────────────────────────────────── */

async function boot() {
    try {
        db = await loadAll();
    } catch (err) {
        console.error(err);
        mainEl.innerHTML = `<div class="error"><h2>Could not load the collection</h2><p>${esc(err.message)}</p>
            <p>Serve the repo over HTTP (for example <code>python3 -m http.server 8000</code> from the repo root) and open <code>/navigator.html</code>.
            If <code>navigator/files.json</code> is missing, run <code>node dev/make-navigator.mjs</code>.</p></div>`;
        return;
    }
    preview = createPreview({ db, linkFor, go: (path) => go({ open: path || '' }, true) });
    renderNav();
    window.addEventListener('hashchange', route);
    route();
}
boot();
