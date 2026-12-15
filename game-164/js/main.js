// StoryCrafter — boot, modes (title, book, stage), the act() wrapper that routes sim events to the UI and the sound,
// keyboard shortcuts, saving, and the ?debug=1 hooks. The game is turn-based: nothing runs on a clock except the stage.

import { setupCloudSave } from '../../lib/core/cloud-ui.js';
import { SAVE_KEY, VERSION } from './config.js';
import { newGame, act as simAct, ready, bookAt } from './sim/game.js';
import { TALE_BY_ID, VILLAGE_BY_ID, VILLAGES, QUEST_BY_ID } from './sim/data/tales.js';
import { BOOK_BY_ID } from './sim/data/books.js';
import { BY_ID } from './sim/data/elements.js';
import { plan } from './sim/bot.js';
import { loadSettings, saveSettings, hasSave, saveGame, loadGame, clearSave, loadStudio, saveStudio } from './save.js';
import { Audio } from './audio.js';
import { Stage } from './view/stage.js';
import { Book, endingName } from './ui/book.js';
import * as S from './ui/screens.js';
import { Studio } from './ui/studio.js';

const $ = (id) => document.getElementById(id);
const DEBUG = new URLSearchParams(location.search).has('debug');

const settings = loadSettings();
const audio = new Audio();
audio.setVolumes(settings.sfx, settings.music);

let G = null;
let mode = 'title';
const seen = {};          // every sim event type seen, for the tests
let deferred = [];        // events held back until the telling's result card is closed
let telling = false;
/** The music of the book you are in. */
const tune = () => (G ? BOOK_BY_ID[bookAt(G)].music : 'village');

// ------------------------------------------------------------------ the act() wrapper
function act(cmd) {
    const ok = simAct(G, cmd);
    const evs = G.events.splice(0);
    for (const e of evs) seen[e.type] = (seen[e.type] || 0) + 1;
    handle(evs);
    queueSave();
    return ok;
}

function handle(evs) {
    const gifts = [], pages = [];
    let arrive = null;
    for (const e of evs) {
        switch (e.type) {
            case 'placed': audio.fx('place'); break;
            case 'removed': audio.fx('peel'); break;
            case 'nope': audio.fx('nope'); S.toast(e.reason, { warn: true }); break;
            case 'arrive': arrive = e; break;
            case 'gift': if (arrive || !telling) gifts.push(e.el); else deferred.push(e); break;
            case 'page': if (arrive) pages.push(e.tale); else if (telling) deferred.push(e); else S.toast(`A new page: ${TALE_BY_ID[e.tale].title}`); break;
            case 'box': S.toast(e.count ? `The sticker box is open: ${e.count} more stickers to play with!` : 'Every sticker from your finished books is already in your tray.', { life: 4 }); if (e.count) audio.fx('craft'); book.render(); break;
            case 'told': break;
            default: if (telling) deferred.push(e); else afterEvent(e);
        }
    }
    if (arrive) {
        audio.fx('travel');
        if (arrive.first) {
            S.renderArrive(arrive.village, gifts, pages);
            S.hide('map');
            S.show('arrive');
        } else S.toast(`You are in ${VILLAGE_BY_ID[arrive.village].name}.`);
        const first = VILLAGE_BY_ID[arrive.village].tales.find((t) => G.pages.includes(t));
        if (first) book.goto(first);
        S.renderTop(G);
        book.render();
    } else if (gifts.length && !telling) {
        for (const id of gifts) S.toast(`New sticker: ${BY_ID[id].name}`, { el: id });
        book.renderTray();
    }
}

let bookDoneAt = -1e9;
/** An event shown once the telling is over (or straight away outside one). */
function afterEvent(e) {
    switch (e.type) {
        case 'gift': S.toast(`New sticker: ${BY_ID[e.el].name}`, { el: e.el }); break;
        case 'crafted': guide.tip('craft'); break;
        case 'page': S.toast(`A new page in your book: ${TALE_BY_ID[e.tale].title}`); guide.tip('page'); break;
        case 'spark': audio.fx('spark'); break;
        case 'village': {
            const B = BOOK_BY_ID[VILLAGE_BY_ID[e.village].book];
            if (VILLAGE_BY_ID[e.village].need === 0) break; // a book's first place opens with the book itself
            S.toast(`${VILLAGE_BY_ID[e.village].name} has come back out of the grey! Open the map${B.id === bookAt(G) ? '' : ` of ${B.short}`} to travel there.`, { life: 5 });
            guide.tip('map');
            break;
        }
        case 'book': // finishing a book announces the books it opens on its own screen
            if (performance.now() - bookDoneAt > 1500) S.toast(`A new book is on the shelf: ${BOOK_BY_ID[e.book].title}!`, { life: 5 });
            guide.tip('shelf'); S.renderTop(G); break;
        case 'bookdone': bookDoneAt = performance.now(); setTimeout(() => { if (!G.won) showBookDone(e.book); }, 400); break;
        case 'won': setTimeout(showWon, 400); break;
        default: break;
    }
}

let saveTimer = 0;
function queueSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => { saveNow(); cloudUI.autosave(); }, 250);
}
function saveNow() { if (G) saveGame(G, { page: book.tale }); }

// ------------------------------------------------------------------ the book
const guide = new S.Guide(settings, () => saveSettings(settings));
const book = new Book({ game: () => G, act, audio, onPlay: () => playTale(), toast: S.toast });
const album = new S.Album(() => G);
const studio = new Studio({ audio, load: loadStudio, save: saveStudio });

/** The Sticker Studio, from the book's top bar or (with a saved book) from the title. */
function openStudio(fromTitle = false) {
    let g = G;
    if (fromTitle) {
        const s = loadGame();
        if (!s) { S.toast('That saved book could not be opened.', { warn: true }); return; }
        g = s.G;
    }
    const back = mode;
    mode = 'studio';
    guide.hideNow();
    S.hideAll();
    $('desk').hidden = true;
    $('title').hidden = true;
    studio.open(g, () => {
        if (back === 'title' || fromTitle) { showTitle(); return; }
        mode = 'book';
        $('desk').hidden = false;
        S.renderTop(G);
        book.render();
        guide.resume();
    });
}

function openBook() {
    mode = 'book';
    S.hideAll();
    $('desk').hidden = false;
    $('stage').hidden = true;
    S.renderTop(G);
    book.render();
    audio.play(tune());
    guide.tip('start');
}

// the desk re-checks Folio's tips after every change on the page
const obs = new MutationObserver(() => { if (mode === 'book' && G && ready(G, book.tale)) guide.tip('ready'); });
obs.observe($('slots'), { childList: true });

// ------------------------------------------------------------------ the stage
const stage = new Stage($('stage-canvas'), {
    audio, settings,
    onLine: (text, typing) => {
        $('caption-text').textContent = text;
        $('caption').classList.toggle('typing', !!typing);
        $('caption').hidden = !text;
    },
    onDone: () => showResult(),
});

let lastTold = null;
function playTale() {
    if (mode !== 'book' || !ready(G, book.tale)) return;
    telling = true;
    deferred = [];
    const ok = act({ t: 'play', tale: book.tale });
    if (!ok) { telling = false; return; }
    lastTold = G.last;
    startStage();
}

function startStage() {
    mode = 'stage';
    guide.hideNow();
    $('stage').hidden = false;
    $('result').hidden = true;
    $('caption').hidden = true;
    $('stage-skip').hidden = false;
    audio.play('stage');
    stage.begin(TALE_BY_ID[lastTold.tale], lastTold);
}

function showResult() {
    const L = lastTold, T = TALE_BY_ID[L.tale];
    $('stage-skip').hidden = true;
    $('caption').hidden = true;
    $('result-ending').innerHTML = L.end
        ? `<b></b>${L.newEnding ? ' · a new ending!' : ''}`
        : 'The tale wandered off without an ending.';
    if (L.end) $('result-ending').querySelector('b').textContent = endingName(L.end);
    const made = $('result-made');
    made.innerHTML = '';
    if (L.crafted.length) {
        made.insertAdjacentHTML('beforeend', '<div class="gifts-head">New stickers crafted!</div>');
        L.crafted.forEach((id, i) => made.appendChild(S.giftCard(id, i)));
        audio.fx('craft');
    }
    const ul = $('result-quests');
    ul.innerHTML = '';
    let main = false;
    for (const qid of L.quests) {
        const q = QUEST_BY_ID[qid];
        const li = document.createElement('li');
        if (q.main) { li.className = 'main'; main = true; }
        li.textContent = `${q.main ? '✦ ' : '❦ '}${q.goal}`;
        const r = [...q.give.map((id) => BY_ID[id].name), ...q.pages.map((t) => `the page "${TALE_BY_ID[t].title}"`)];
        if (r.length) li.textContent += `  →  ${r.join(', ')}`;
        ul.appendChild(li);
    }
    if (!L.quests.length) {
        const open = T.quests.filter((q) => !G.done[q.id] && q.main);
        for (const q of open.slice(0, 2)) {
            const li = document.createElement('li');
            li.className = 'miss';
            li.textContent = `Not this time: ${q.goal}`;
            ul.appendChild(li);
        }
        if (!open.length) { const li = document.createElement('li'); li.className = 'miss'; li.textContent = 'Every ✦ quest here is done. Try other stickers for more endings!'; ul.appendChild(li); }
        else if (!settings.guide.oops) guide.tip('oops');
    }
    if (L.quests.length) audio.fx('quest');
    if (main) audio.play('win', 'stage');
    $('result').hidden = false;
    S.renderTop(G);
    if (matchMedia('(pointer: fine)').matches) $('result-back').focus({ preventScroll: true });
}

function backToBook() {
    if (mode !== 'stage') return;
    stage.close();
    telling = false;
    $('stage').hidden = true;
    $('result').hidden = true;
    mode = 'book';
    const evs = deferred; deferred = [];
    book.render();
    S.renderTop(G);
    audio.play(tune());
    guide.resume();
    for (const e of evs) afterEvent(e);
    saveNow();
}

$('stage-canvas').addEventListener('click', () => stage.next());
$('caption').addEventListener('click', () => stage.next());
$('stage-skip').addEventListener('click', () => stage.skip());
$('result-again').addEventListener('click', () => startStage());
$('result-back').addEventListener('click', () => backToBook());

// ------------------------------------------------------------------ finishing a book, and the end of the game
const BOOK_END = {
    kingdom: 'The last tale is told, and the Heart Tree blazes with every story in Fablemere. The grey melts away and the villages sing. '
        + 'And on the library shelf, three new books have appeared: The Starlight Voyages, Moonlit Monsters and Pirate Tides. '
        + 'Your sticker box (✦ Box, at the top) now holds every Fablemere sticker, so you can take any of them along.',
    stars: 'A brand-new star blazes at the heart of the galaxy, and every moonbase and rocket lights up to cheer. The Starlight Voyages are restored!',
    monsters: 'The moon rolls back into the sky over the graveyard, and every friendly monster dances till dawn. Moonlit Monsters is restored!',
    pirates: 'The whirlpool calms, the sea shines, and the treasure turns out to be the crew you met along the way (and also a lot of gold). Pirate Tides is restored!',
    multiverse: '',
};
let doneBook = null;
function showBookDone(b) {
    const B = BOOK_BY_ID[b];
    doneBook = b;
    $('won-img').hidden = false;
    $('won-img').classList.remove('nopic'); delete $('won-img').dataset.fell;
    $('won-img').src = `art/cover-${b}.webp`;
    $('won-title').textContent = `${B.short} Remembers`;
    const opened = ['stars', 'monsters', 'pirates'].every((x) => G.done[BOOK_BY_ID[x].win]) && b !== 'kingdom'
        ? ' All three new books are restored, and something stranger has appeared on the shelf: The Multiverse, where stickers from every book mix.' : '';
    $('won-text').textContent = BOOK_END[b] + opened + (b === 'kingdom' ? '' : ` Every ${B.short} sticker is in your sticker box now.`);
    $('won-ok').textContent = 'To the library shelf';
    audio.play('finale');
    S.show('won');
}
function showWon() {
    doneBook = null;
    $('won-img').hidden = true;
    $('won-title').textContent = 'Every Story Is Told';
    $('won-text').textContent = 'The doors between the books swing shut gently, each world whole again and every page full of tales. Fablemere, the stars, the moonlit hills, '
        + 'the pirate seas and the Multiverse all remember their stories, because you told them. Free play is open: every page in every book, and the sticker box holds every sticker there is. Make whatever tales you like!';
    $('won-ok').textContent = 'Free play!';
    audio.play('finale');
    S.show('won');
}
function wonOk() {
    S.hide('won'); S.renderTop(G); book.render(); audio.play(tune());
    if (doneBook) { doneBook = null; openPanel('shelf'); }
}
$('won-ok').addEventListener('click', wonOk);

// ------------------------------------------------------------------ the title, the intro, menus
const INTRO = [
    'In the old library of Thimblewick, behind a shelf nobody has dusted in a hundred years, you find a tiny book bound in red leather. It yawns, and says hello.',
    'Its pages are almost all blank. The kingdom has forgotten its stories, and with them its magic: the colours are going grey, and whole villages have vanished into the mist.',
    'One page is left, with empty spaces in it, and a sheet of stickers tucked in the back. Fill the spaces, tell the tale, and see what happens. You are a StoryCrafter now.',
];
let introAt = 0;
function showIntro() {
    introAt = 0;
    $('intro-text').innerHTML = '<p></p>';
    $('intro-text').firstChild.textContent = INTRO[0];
    $('intro-next').textContent = 'Next';
    S.hide('title');
    S.show('intro');
}
$('intro-next').addEventListener('click', () => {
    introAt++;
    if (introAt >= INTRO.length) { S.hide('intro'); openBook(); return; }
    $('intro-text').firstChild.textContent = INTRO[introAt];
    if (introAt === INTRO.length - 1) $('intro-next').textContent = 'Open the book';
    audio.fx('page');
});

function start(seed = 1, intro = true) {
    G = newGame(seed);
    book.page = 0;
    guide.reset();
    if (intro) showIntro(); else openBook();
    saveNow();
}

function cont() {
    const s = loadGame();
    if (!s) { S.toast('That saved book could not be opened.', { warn: true }); return; }
    G = s.G;
    book.page = Math.max(0, G.pages.indexOf(s.ui.page));
    audio.fx('book');
    openBook();
}

function showTitle() {
    mode = 'title';
    S.hideAll();
    stage.close();
    telling = false;
    $('desk').hidden = true;
    $('stage').hidden = true;
    $('btn-continue').hidden = !hasSave();
    $('btn-studio').hidden = !hasSave();
    S.show('title');
    audio.play('title');
}

$('title-menu').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const a = b.dataset.act;
    if (a === 'cloud') { cloudUI.open(); return; }
    if (a === 'continue') cont();
    else if (a === 'studio') openStudio(true);
    else if (a === 'new') {
        if (hasSave() && !window.confirm('Start a new book? The saved one will be lost.')) return;
        audio.fx('book');
        start((Date.now() % 100000) + 1);
    } else S.show(a);
});

$('pause-menu').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const a = b.dataset.act;
    if (a === 'resume') S.hide('pause');
    else if (a === 'cloud') cloudUI.open();
    else if (a === 'quit') { saveNow(); cloudUI.autosave({ force: true }); showTitle(); }
    else S.show(a);
});

$('top-btns').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    openPanel(b.dataset.act);
});
function openPanel(a) {
    if (mode !== 'book') return;
    if (a === 'contents') { S.renderContents(G, book.tale, (t) => { S.hide('contents'); book.goto(t); }); S.show('contents'); }
    else if (a === 'map') openMap(bookAt(G));
    else if (a === 'shelf') { S.renderShelf(G, openShelfBook); S.show('library'); audio.play('title'); }
    else if (a === 'album') { album.render(); S.show('album'); }
    else if (a === 'box') act({ t: 'openbox' });
    else if (a === 'studio') { openStudio(); return; }
    else if (a === 'pause') S.show('pause');
    audio.fx('page', { vol: 0.5 });
}
function openMap(b) {
    S.renderMap(G, b, travel);
    S.show('map');
    audio.play('title');
}
/** A book picked on the shelf: its map, or straight to its first place if you have never been. */
function openShelfBook(b) {
    S.hide('library');
    if (VILLAGES.some((v) => v.book === b && G.visited[v.id])) { openMap(b); return; }
    const first = VILLAGES.find((v) => v.book === b && v.need === 0);
    travel(first.id);
}
$('map-shelf').addEventListener('click', () => { S.hide('map'); openPanel('shelf'); });

function travel(v) {
    if (v === G.at && G.visited[v]) { S.hide('map'); audio.play(tune()); return; }
    act({ t: 'travel', to: v });
    if (!S.isOpen('arrive')) { S.hide('map'); audio.play(tune()); }
}

// closing buttons and the map's music
document.addEventListener('click', (e) => {
    const c = e.target.closest('[data-close]'); if (!c) return;
    const scr = c.closest('.screen');
    S.hide(scr.id);
    if (scr.id === 'map' || scr.id === 'arrive' || scr.id === 'library') audio.play(tune());
});

// settings
const set = { sfx: $('set-sfx'), music: $('set-music'), speed: $('set-speed'), auto: $('set-auto') };
set.sfx.value = settings.sfx; set.music.value = settings.music; set.speed.value = String(settings.speed); set.auto.checked = settings.auto;
const applySettings = () => {
    settings.sfx = +set.sfx.value; settings.music = +set.music.value; settings.speed = +set.speed.value; settings.auto = set.auto.checked;
    audio.setVolumes(settings.sfx, settings.music);
    saveSettings(settings);
};
for (const el of Object.values(set)) el.addEventListener('input', applySettings);
set.sfx.addEventListener('change', () => audio.fx('place'));
$('set-delete').addEventListener('click', () => {
    if (!hasSave()) { S.toast('There is no saved book.'); return; }
    if (!window.confirm('Delete the saved book? This cannot be undone.')) return;
    clearTimeout(saveTimer);
    G = null; // A later pagehide must not save the deleted book again.
    clearSave();
    settings.guide = {}; saveSettings(settings);
    $('btn-continue').hidden = true;
    S.toast('The saved book is gone.');
    if (mode !== 'title') showTitle();
});

// ------------------------------------------------------------------ keyboard
window.addEventListener('keydown', (e) => {
    if (mode === 'studio') return; // the studio reads its own keys
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    const topScreen = S.top();
    if (k === 'Escape') {
        if (topScreen && !['title', 'intro', 'won'].includes(topScreen)) { S.hide(topScreen); if (['map', 'library'].includes(topScreen)) audio.play(tune()); }
        else if (mode === 'stage') { if (!$('result').hidden) backToBook(); else stage.skip(); }
        else if (mode === 'book' && !topScreen) {
            if (book.picked || book.pickedSlot) book.unpick(); else S.show('pause');
        }
        e.preventDefault();
        return;
    }
    if (topScreen) return; // buttons handle Enter and Space themselves
    if (mode === 'stage') {
        if (!$('result').hidden) { if (k === 'Enter') { backToBook(); e.preventDefault(); } return; }
        if (k === ' ' || k === 'Enter' || k === 'ArrowRight') { stage.next(); e.preventDefault(); }
        return;
    }
    if (mode !== 'book') return;
    if (e.target.closest?.('input, select, textarea')) return;
    const key = k.toLowerCase();
    if (k === 'Enter' && !e.target.closest?.('button')) { playTale(); e.preventDefault(); }
    else if (k === 'ArrowLeft') book.flip(-1);
    else if (k === 'ArrowRight') book.flip(1);
    else if (key === 'h') book.hint();
    else if (key === 'c') openPanel('contents');
    else if (key === 'm') openPanel('map');
    else if (key === 'a') openPanel('album');
    else if (key === 'l') openPanel('shelf');
    else if (key === 's') openPanel('studio');
});

// ------------------------------------------------------------------ sizing, audio unlock, saving in the background
function fit() {
    const h = window.visualViewport?.height || window.innerHeight;
    document.documentElement.style.setProperty('--vh', `${Math.round(h)}px`);
    if (mode === 'stage') stage.resize();
}
window.addEventListener('resize', fit);
window.visualViewport?.addEventListener('resize', fit);
fit();

const unlock = () => audio.init();
window.addEventListener('pointerdown', unlock, true);
window.addEventListener('keydown', unlock, true);

document.addEventListener('visibilitychange', () => { if (document.hidden) { saveNow(); if (studio.isOpen) studio.saveNow(); } });
window.addEventListener('pagehide', () => { saveNow(); if (studio.isOpen) studio.saveNow(); });

const cloudUI = setupCloudSave({
    game: 'game-164', keys: SAVE_KEY, version: VERSION,
    summary: (s) => `${Object.keys(s.data.done).length} quests complete`,
    flush: () => { if (mode !== 'title') saveNow(); if (studio.isOpen) studio.saveNow(); },
});

// ------------------------------------------------------------------ the stage's clock
let lastT = performance.now();
function loop(t) {
    const dt = Math.min(0.1, (t - lastT) / 1000);
    lastT = t;
    if (mode === 'stage') stage.frame(dt);
    requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// ------------------------------------------------------------------ boot
$('version').textContent = `v${VERSION}`;
showTitle();

// ------------------------------------------------------------------ debug hooks (?debug=1)
if (DEBUG) {
    let auto = 0;
    const tick = () => {
        if (!G) return;
        if (mode === 'stage') { if (!$('result').hidden) backToBook(); else stage.skip(); return; }
        const t = S.top();
        if (t === 'won') { wonOk(); return; }
        if (t) { S.hide(t); return; }
        if (G.won) { clearInterval(auto); auto = 0; return; }
        const p = plan(G);
        if (!p) { clearInterval(auto); auto = 0; console.warn('[autoplay] stuck'); return; }
        if (p[0].t === 'travel') { travel(p[0].to); return; }
        book.goto(p[0].tale);
        for (const c of p.slice(0, -1)) act(c);
        book.renderSlots();
        playTale();
    };
    window.__sc = {
        get G() { return G; },
        get mode() { return mode; },
        get top() { return S.top(); },
        seen, book, stage, audio, settings, studio,
        openStudio,
        act,
        start: (seed = 1, intro = false) => start(seed, intro),
        cont,
        play: () => playTale(),
        back: () => backToBook(),
        autoplay(on = true, ms = 60) { clearInterval(auto); auto = on ? setInterval(tick, ms) : 0; },
        get autoplaying() { return !!auto; },
        save: saveNow,
    };
}
