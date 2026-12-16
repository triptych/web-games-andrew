// Pocket Garden: the games collection as a retro handheld. This file is the
// console itself: the screen stack, the click wheel and keyboard, swipes,
// favorites (shared with the Garden), the cartridge launch, shuffle, the
// boot screen, and the box-art sleeve and backdrop beside the device on
// wide screens.

import games from '../../js/gamedata.js';
import { GENRES, genreOf } from '../../garden/js/genres.js';
import { Store, FAV_KEY } from './store.js';
import { sfx, unlockAudio, setSound } from './sound.js';
import { attachWheel } from './wheel.js';
import { ICONS } from './icons.js';
import { ListView, DetailView, CoverFlowView, SearchView, TextView, gameArt, gameIconHTML } from './views.js';
import { PetView, petGlyph, petCaption, currentMem } from './pet.js';
import { Messenger, MessagesView, NameView, FREQ, openThread } from './messages.js';
import { LoungeView, loungeCaption } from './lounge.js';
import { pendingOrders } from './lounge-data.js';
import { Cloud, CloudView } from './cloud.js';
import { Live } from './live.js';
import { musicMenu, gameHasMusic, MusicView } from './music.js';
import { playerCounts, cachedCounts, playersLabel } from '../../lib/core/stats.js';
import { esc, excerpt, gameNo, thumbUrl, playUrl, sortKey, timeAgo, shuffled } from './util.js';

/** Shown in About; bump it with any change to the console. */
export const CONSOLE_VERSION = '1.10.0';

const $ = (id) => document.getElementById(id);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const wide = matchMedia('(min-width: 760px) and (min-height: 560px)');
/** Running as an installed app rather than in a browser tab. */
const standalone = () => matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true;

// The collection. ./live.js brings in a newer js/gamedata.js while the console
// is open, so these are filled in place (fillCollection) and every screen,
// Messages, the Lounge and the Dragonfly keep the same arrays and map.
const ALL = [];
const NEWEST = [];
const ALPHA = [];
/** How many games Recently Updated lists. */
const UPDATED_COUNT = 30;
const byId = new Map();
const GENRE_GROUPS = [];
const replaceAll = (arr, items) => arr.splice(0, arr.length, ...items);
function fillCollection(list) {
    const next = list.filter((g) => g && g.id && g.folder);
    replaceAll(ALL, next);
    replaceAll(NEWEST, [...next].sort((a, b) => gameNo(b) - gameNo(a)));
    replaceAll(ALPHA, [...next].sort((a, b) => sortKey(a).localeCompare(sortKey(b)) || gameNo(a) - gameNo(b)));
    byId.clear();
    for (const g of next) byId.set(g.id, g);
    replaceAll(GENRE_GROUPS, GENRES.map((genre) => ({ genre, games: NEWEST.filter((g) => genreOf(g).id === genre.id) })).filter((x) => x.games.length));
}
fillCollection(games);
const genreText = (g) => {
    const x = genreOf(g);
    return `${x.short} ${x.name} ${x.id}`;
};

const SHELLS = [
    ['mint', 'Mint', '#9fdcc0'],
    ['charcoal', 'Charcoal', '#2b3033'],
    ['tangerine', 'Tangerine', '#ffad73'],
    ['lilac', 'Lilac', '#c7b5ff'],
    ['atomic', 'Atomic Purple', '#6a4fa8'],
];
const GLOWS = [
    ['mint', 'Mint glow'],
    ['amber', 'Amber'],
    ['ice', 'Ice blue'],
    ['paper', 'Pocket LCD'],
];

class App {
    constructor() {
        this.store = new Store(ALL);
        this.stack = [];
        this.views = $('views');
        this.device = $('device');
        this.lcd = $('lcd');
        this.base = location.pathname + location.search;
        this.lastPointer = 'mouse';
        /** When each game was added and last changed: null while loading, {} if it can't be read. */
        this.updates = null;
        this.allGames = ALL;
        this.version = CONSOLE_VERSION;
        /** How many players each game has had (lib/core/stats.js): the last known counts, then fresh ones. */
        this.counts = cachedCounts();
        this.countsLoading = true;
        // sign-in and backups (./cloud.js); lib/core/cloud.js has already taken a sign-in link out of the address
        this.cloud = new Cloud(this);

        $('model').textContent = `PG-${ALL.length}`;
        $('boot-count').textContent = ALL.length;
        this.applySettings();
        this.bindWheel();
        this.bindKeys();
        this.bindScreen();
        this.bindChrome();
        this.initBattery();
        // Messages: the characters of the games you've played, texting you (./messages.js)
        this.messenger = new Messenger(this, { all: ALL, byId, store: this.store });
        this.messenger.on(() => this.messagesChanged());
        this.loadUpdates();
        // the Lounge's cast: who has a walking sprite, and their save keys (dev/make-sprites.py --cast)
        this.castReady = fetch('lounge-cast.json')
            .then((r) => (r.ok ? r.json() : {}))
            .catch(() => ({}))
            .then((c) => (this.loungeCast = c && typeof c === 'object' ? c : {}));

        const deep = decodeURIComponent(location.hash.slice(1));
        history.replaceState({ d: 1 }, '', this.base);
        this.push(this.homeView(), { animate: false });
        this.boot(!this.route(deep, { animate: false }));
        this.messenger.start();
        this.messagesChanged();
        this.cloud.boot();
        this.refreshCounts();
        // new games, versions, characters and console updates while it stays open (./live.js)
        this.live = new Live(this);
        this.live.start();
        $('notif').addEventListener('click', () => {
            const id = $('notif').dataset.id;
            this.hideNotif();
            if (!id || this.launching || this.busy) return;
            this.wake();
            this.feedback();
            openThread(this, this.messenger, id);
        });

        addEventListener('popstate', (e) => this.onPop(e));
        // a #game-NNN (or #search…) link followed while the console is already open
        addEventListener('hashchange', () => {
            const hash = decodeURIComponent(location.hash.slice(1));
            if (!hash || this.launching || this.top.currentGame?.()?.id === hash) return;
            history.replaceState({ d: this.stack.length }, '', this.base);
            this.route(hash);
        });

        // installing it as an app (../lib/pwa.js registers the service worker)
        addEventListener('pwa-installable', () => this.installChanged(true));
        addEventListener('pwa-installed', () => {
            this.installChanged(false);
            this.toast('📲 Pocket Garden is installed');
        });
        this.precache();
        addEventListener('storage', (e) => {
            if (e.key === FAV_KEY || e.key === null) {
                this.store.reload();
                this.favsChanged();
            }
        });
        addEventListener('pageshow', (e) => {
            if (e.persisted) this.endLaunch();
        });
        let rt = 0;
        addEventListener('resize', () => {
            cancelAnimationFrame(rt);
            rt = requestAnimationFrame(() => this.top?.layout());
        });
        wide.addEventListener?.('change', () => this.focused && this.paintFocus(this.focused));
        document.documentElement.classList.add('ready');
    }

    /**
     * Open what a link asks for: a game's cartridge (#game-135), or one of
     * the app's home-screen shortcuts (#search, #favorites, #shuffle, #new,
     * #updated, #genres, #cover, #dragonfly, #messages). Returns whether it opened anything.
     */
    route(hash, { animate = true } = {}) {
        const g = byId.get(hash);
        if (g) {
            this.openGame(NEWEST, NEWEST.indexOf(g), { animate });
            return true;
        }
        const go = {
            search: () => this.openSearch(''),
            favorites: () => this.push(this.favoritesView(), { animate }),
            recent: () => this.push(this.recentView(), { animate }),
            popular: () => this.push(this.popularView(), { animate }),
            new: () => this.push(this.gamesList('New Arrivals', NEWEST), { animate }),
            updated: () => this.push(this.updatedView(), { animate }),
            genres: () => this.push(this.genresView(), { animate }),
            cover: () => this.push(new CoverFlowView(this, { list: [...ALPHA], index: 0 }), { animate }),
            dragonfly: () => this.openPet({ animate }),
            messages: () => this.openMessages({ animate }),
            lounge: () => this.openLounge({ animate }),
            cloud: () => this.openCloud({ animate }),
            shuffle: () => this.shuffle(),
        }[hash];
        if (!go) return false;
        go();
        return true;
    }

    // ------------------------------------------------------------ installing

    /** Jump from a game's cartridge to that game's tracks in the music player. */
    hasMusic(g) {
        return gameHasMusic(g);
    }

    openGameMusic(g) {
        this.push(new MusicView(this, ALL, 'game', g.folder));
    }

    canInstall() {
        return !standalone() && !!window.pwaCanInstall?.();
    }

    /** The browser said it can (or can no longer) install: show or hide the menu item. */
    installChanged(available) {
        const home = this.stack[0];
        home?.refresh();
        if (available && !this.installOffered && !standalone()) {
            this.installOffered = true;
            setTimeout(() => this.toast('📲 Pocket Garden can be installed as an app'), 2400);
        }
    }

    async install() {
        if (standalone()) return this.toast('Already running as an app');
        if (window.pwaCanInstall?.()) {
            const outcome = await window.installGame();
            if (outcome === 'accepted') this.say('Installing Pocket Garden');
            this.stack[0]?.refresh();
            return;
        }
        this.push(this.installHelpView());
    }

    /** The console's own files: kept by the service worker, and refreshed before a console update reloads. */
    ownFiles() {
        return [
            './',
            'css/console.css',
            'js/main.js',
            'js/views.js',
            'js/wheel.js',
            'js/sound.js',
            'js/store.js',
            'js/util.js',
            'js/icons.js',
            'js/pet.js',
            'js/pixel-dragonfly.js',
            'js/messages.js',
            'js/gifts.js',
            'js/lounge.js',
            'js/lounge-data.js',
            'js/cloud.js',
            'js/live.js',
            'js/music.js',
            'music-library.json',
            '../lib/core/cloud.js',
            '../lib/core/stats.js',
            'lounge-cast.json',
            'img/bartender.png',
            '../garden/avatar/avatar.json',
            '../garden/avatar/avatar.webp',
            '../garden/avatar/avatar-tiny.webp',
            'manifest.webmanifest',
            'icons/icon.svg',
            'icons/icon-192.png',
            'icons/apple-touch-icon.png',
            '../js/gamedata.js',
            '../js/updates.json',
            '../garden/js/genres.js',
            '../garden/js/dragonfly-talk.js',
            '../lib/pwa.js',
            // the self-hosted fonts (lib/fonts/), loaded before the worker took over: their stylesheets and the files used so far
            ...[...document.querySelectorAll('link[rel="stylesheet"][href*="lib/fonts/"]')].map((l) => l.href),
            ...performance.getEntriesByType('resource').map((e) => e.name).filter((u) => u.includes('/lib/fonts/files/')),
        ].filter(Boolean);
    }

    /** Ask the service worker to keep the console's own files, so it opens offline. */
    precache() {
        if (!('serviceWorker' in navigator)) return;
        navigator.serviceWorker.addEventListener('message', (e) => {
            if (e.data?.type === 'precached') this.offlineReady = e.data.count;
        });
        // once the fonts are in, so the list has the font files this page uses
        Promise.all([navigator.serviceWorker.ready, document.fonts?.ready])
            .then(([reg]) => reg.active?.postMessage({ type: 'precache', urls: this.ownFiles().map((f) => new URL(f, location.href).href) }))
            .catch(() => {});
    }

    // ------------------------------------------------------------ screen stack

    get top() {
        return this.stack[this.stack.length - 1];
    }

    push(view, { animate = true, url = null } = {}) {
        const prev = this.top;
        const el = view.mount();
        this.views.append(el);
        view.build();
        this.stack.push(view);
        if (this.stack.length > 1) history.pushState({ d: this.stack.length }, '', url ?? this.base);
        if (prev) {
            prev.hidden();
            prev.el.inert = true;
            this.slide(prev.el, 'out-l', animate, () => (prev.el.hidden = true));
        }
        this.slide(el, 'in-r', animate && !!prev);
        this.updateStatus();
        requestAnimationFrame(() => view.shown());
    }

    popTo(depth) {
        depth = Math.max(1, depth);
        if (this.stack.length <= depth) return;
        const leaving = this.stack.splice(depth);
        leaving.forEach((v, i) => {
            v.destroy();
            if (i === leaving.length - 1) this.slide(v.el, 'out-r', true, () => v.el.remove());
            else v.el.remove();
        });
        const top = this.top;
        top.el.inert = false;
        this.slide(top.el, 'in-l', true);
        top.refresh();
        this.updateStatus();
        requestAnimationFrame(() => top.shown());
    }

    slide(el, anim, animate, done) {
        clearTimeout(el._slide);
        el.hidden = false;
        if (!animate) {
            el.dataset.anim = '';
            done?.();
            return;
        }
        el.dataset.anim = anim;
        el._slide = setTimeout(() => {
            el.dataset.anim = '';
            done?.();
        }, 270);
    }

    back() {
        if (this.launching || this.busy) return;
        this.wake();
        if (this.top.onBack?.()) {
            sfx.back();
            return;
        }
        if (this.stack.length <= 1) return this.deny();
        sfx.back();
        this.buzz(6);
        if (history.state?.d === this.stack.length) history.back();
        else this.popTo(this.stack.length - 1);
    }

    onPop(e) {
        if (this.launching) return;
        const d = e.state?.d ?? 1;
        if (d < this.stack.length) this.popTo(d);
    }

    replaceUrl(url) {
        history.replaceState({ d: this.stack.length }, '', url);
    }

    updateStatus() {
        const t = this.top;
        if (!t) return;
        for (const v of this.stack) v.el.classList.toggle('is-top', v === t);
        $('st-title').textContent = t.statusTitle();
        $('st-back').hidden = this.stack.length <= 1;
        $('st-fav').textContent = `★${this.store.favs.length}`;
        const un = this.messenger?.unreadTotal() || 0;
        $('st-msg').hidden = !un;
        $('st-msg').textContent = `✉${un > 99 ? '99+' : un}`;
        $('st-msg').setAttribute('aria-label', `${un} unread messages`);
        $('st-fav').setAttribute('aria-label', `${this.store.favs.length} favorites`);
        $('st-play').classList.toggle('on', t.type === 'detail');
        this.lcd.dataset.view = t.type;
    }

    // ------------------------------------------------------------ input

    bindWheel() {
        attachWheel($('wheel'), $('wheel-center'), {
            down: () => {
                this.lastPointer = 'wheel';
                this.wake();
            },
            tick: (d) => this.tick(d),
            press: (b) => this.button(b),
            select: () => this.select(),
            hold: () => this.hold(),
        });
        // remember whether the last touch was a finger, so haptics only buzz for fingers
        $('wheel').addEventListener('pointerdown', (e) => (this.touch = e.pointerType === 'touch'), true);
        $('wheel-center').addEventListener('pointerdown', (e) => (this.touch = e.pointerType === 'touch'), true);
    }

    wake() {
        unlockAudio();
        this.skipBoot();
    }

    tick(d) {
        if (this.launching || this.busy) return;
        this.skipBoot();
        const now = performance.now();
        this.ticks = (this.ticks || []).filter((t) => now - t < 280);
        this.ticks.push(now);
        const fast = this.ticks.length >= 6;
        if (this.top.onTick(d, fast) !== false) {
            sfx.tick();
            this.buzz(4);
            this.blink();
        }
    }

    button(b) {
        if (this.launching || this.busy) return;
        this.wake();
        if (b === 'menu') return this.back();
        sfx.press();
        this.buzz(8);
        this.blink();
        if (b === 'prev') this.top.onPrev();
        else if (b === 'next') this.top.onNext();
        else if (b === 'play') this.top.onPlay();
    }

    select() {
        if (this.launching || this.busy) return;
        this.wake();
        this.feedback();
        this.top.onSelect();
    }

    hold() {
        if (this.launching || this.busy) return;
        this.top.onHold();
    }

    /** The sound and buzz of a press made on the screen rather than the wheel. */
    feedback(kind = 'select') {
        if (kind === 'tick') sfx.tick();
        else if (kind === 'press') sfx.press();
        else sfx.select();
        this.buzz(kind === 'tick' ? 4 : 10);
        this.blink();
    }

    bindKeys() {
        // the Lounge walks with the arrows (and WASD) and lets go on keyup
        addEventListener('keyup', (e) => this.top?.onKey?.(e, false));
        addEventListener('blur', () => this.top?.keys?.clear?.());
        addEventListener('keydown', (e) => {
            if (e.ctrlKey || e.metaKey || e.altKey) return;
            const k = e.key;
            const typing = e.target.closest?.('input, textarea');
            this.touch = false;
            if (!typing && this.top?.onKey && !this.launching && !this.busy && !(e.target.closest?.('button, a') && (k === 'Enter' || k === ' '))) {
                this.wake();
                if (this.top.onKey(e, true)) {
                    e.preventDefault();
                    return;
                }
            }
            if (typing) {
                if (k === 'ArrowDown' || k === 'ArrowUp') {
                    e.preventDefault();
                    if ('zone' in this.top) this.top.zone = 'list';
                    this.top.renderZone?.();
                    this.tick(k === 'ArrowDown' ? 1 : -1);
                } else if (k === 'Enter') {
                    e.preventDefault();
                    this.wake();
                    this.top.enterFromInput?.();
                } else if (k === 'Escape') {
                    e.preventDefault();
                    e.target.blur();
                    this.back();
                }
                return;
            }
            // a focused real button or link activates itself
            if ((k === 'Enter' || k === ' ') && e.target.closest?.('button, a')) return;
            const t = this.top;
            const horizontal = t.type === 'cover';
            let handled = true;
            switch (k) {
                case 'ArrowDown':
                    this.tick(1);
                    break;
                case 'ArrowUp':
                    this.tick(-1);
                    break;
                case 'ArrowRight':
                    if (horizontal) this.tick(1);
                    else if (t.type === 'detail') this.button('next');
                    else this.select();
                    break;
                case 'ArrowLeft':
                    if (horizontal) this.tick(-1);
                    else if (t.type === 'detail') this.button('prev');
                    else this.back();
                    break;
                case 'Enter':
                    this.select();
                    break;
                case 'Escape':
                case 'Backspace':
                    this.back();
                    break;
                case ' ':
                    this.button('play');
                    break;
                case 'PageDown':
                    this.button('next');
                    break;
                case 'PageUp':
                    this.button('prev');
                    break;
                case 'Home':
                    t.onHome();
                    break;
                case 'End':
                    t.onEnd();
                    break;
                case 'f':
                case 'F':
                case '*':
                    this.wake();
                    this.hold();
                    break;
                case '/':
                    this.wake();
                    this.openSearch('');
                    break;
                default:
                    if (/^[a-z0-9]$/i.test(k) && !this.launching && !this.busy) {
                        this.wake();
                        if (this.top.acceptsTyping) this.top.typeChar(k);
                        else this.openSearch(k);
                    } else handled = false;
            }
            if (handled) e.preventDefault();
        });
    }

    /** Swipes on the screen: right to go back (left/right flips cartridges). */
    bindScreen() {
        const v = this.views;
        let s = null;
        v.addEventListener('pointerdown', (e) => {
            this.touch = e.pointerType === 'touch';
            this.wake();
            s = e.pointerType === 'mouse' ? null : { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId };
        });
        v.addEventListener('pointerup', (e) => {
            if (!s || e.pointerId !== s.id) return;
            const dx = e.clientX - s.x;
            const dy = e.clientY - s.y;
            const dt = performance.now() - s.t;
            s = null;
            if (this.launching || this.busy) return;
            if (dt < 700 && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.6) {
                this.swiped = true;
                setTimeout(() => (this.swiped = false), 80);
                this.top.onSwipe(dx > 0 ? 'right' : 'left');
            }
        });
        v.addEventListener('pointercancel', () => (s = null));
    }

    bindChrome() {
        $('st-back').addEventListener('click', () => this.back());
        // the dragonfly pressed into the shell, bottom right: it opens the Dragonfly screen
        $('emboss').addEventListener('click', () => {
            if (this.launching || this.busy) return;
            this.wake();
            this.feedback('press');
            this.openPet();
        });
        $('sleeve').addEventListener('click', (e) => {
            const g = this.sleeveGame;
            if (!g) return;
            if (e.target.closest('.sl-play')) {
                e.preventDefault();
                this.wake();
                this.play(g);
            } else if (e.target.closest('.sl-star')) {
                this.wake();
                this.toggleFav(g);
            } else if (e.target.closest('.sl-open')) {
                this.wake();
                this.feedback();
                if (this.top.type === 'detail' && this.top.currentGame() === g) return;
                const list = this.top.gameList?.() || NEWEST;
                const i = list.indexOf(g);
                this.openGame(i >= 0 ? list : NEWEST, i >= 0 ? i : NEWEST.indexOf(g));
            }
        });
    }

    // ------------------------------------------------------------ feedback

    deny() {
        sfx.deny();
        this.buzz([10, 30, 10]);
        this.lcd.classList.remove('deny');
        void this.lcd.offsetWidth;
        this.lcd.classList.add('deny');
    }

    bump(el, dir = 1) {
        sfx.bump();
        if (!el || reduceMotion.matches || !el.animate) return;
        el.animate([{ transform: 'none' }, { transform: `translateY(${-dir * 7}px)` }, { transform: 'none' }], { duration: 200, easing: 'ease-out' });
    }

    buzz(p) {
        if (!this.touch || !this.store.settings.haptics || !navigator.vibrate) return;
        try {
            navigator.vibrate(p);
        } catch {
            /* not allowed */
        }
    }

    blink() {
        const led = $('led');
        led.classList.remove('blink');
        void led.offsetWidth;
        led.classList.add('blink');
    }

    say(text) {
        clearTimeout(this.sayT);
        this.sayT = setTimeout(() => ($('live').textContent = text || ''), 140);
    }

    toast(text) {
        const t = $('toast');
        t.textContent = text;
        t.classList.remove('on');
        void t.offsetWidth;
        t.classList.add('on');
        clearTimeout(this.toastT);
        this.toastT = setTimeout(() => t.classList.remove('on'), 1900);
    }

    azFlash(letter) {
        const el = $('az');
        el.textContent = letter;
        el.classList.add('on');
        clearTimeout(this.azT);
        this.azT = setTimeout(() => el.classList.remove('on'), 520);
    }

    burst() {
        if (reduceMotion.matches) return;
        const b = document.createElement('div');
        b.className = 'burst';
        b.setAttribute('aria-hidden', 'true');
        b.innerHTML = Array.from({ length: 10 }, (_, i) => `<i style="--a:${i * 36}deg;--d:${0.55 + (i % 3) * 0.18}">★</i>`).join('');
        this.lcd.append(b);
        setTimeout(() => b.remove(), 900);
    }

    // ------------------------------------------------------------ actions

    openGame(list, index, { animate = true } = {}) {
        if (index < 0 || !list[index]) return this.deny();
        // its own copy: the collection can change under it (./live.js)
        this.push(new DetailView(this, { list: [...list], index }), { animate, url: `#${list[index].id}` });
    }

    /** The Dragonfly screen (already on it: give it a pet). */
    openPet({ animate = true } = {}) {
        if (this.top instanceof PetView) return this.top.pet();
        this.push(new PetView(this, { genreGroups: GENRE_GROUPS, byId }), { animate });
    }

    /** Messages: friend requests, the address book and every conversation. */
    openMessages({ animate = true } = {}) {
        if (this.top instanceof MessagesView) return;
        this.push(new MessagesView(this, { m: this.messenger }), { animate });
    }

    /** The Lounge (already there: nothing to do). A friend who asked for something comes in first. */
    async openLounge({ animate = true, guest = null } = {}) {
        if (this.top instanceof LoungeView) return;
        await this.castReady;
        this.push(new LoungeView(this, { m: this.messenger, cast: this.loungeCast || {}, byId, guest }), { animate });
    }

    /** The Cloud screen: sign in, back up and restore the Pocket Garden and the games' saves. */
    openCloud({ animate = true } = {}) {
        if (this.top instanceof CloudView) return this.top.refresh();
        this.push(new CloudView(this, { cloud: this.cloud }), { animate });
    }

    /** Signed in or out, or the backup changed: the Cloud screens and the main menu's Cloud row. */
    cloudChanged() {
        for (const v of this.stack) if (v instanceof CloudView) v.refresh();
        const home = this.stack[0];
        const i = home?.items?.findIndex((x) => x.label === 'Cloud') ?? -1;
        const meta = i >= 0 ? home.row?.(i)?.querySelector('.r-meta') : null;
        if (meta) meta.textContent = this.cloud.signedIn ? 'On' : '';
    }

    /** '57 players' for a game, or '' while the counts aren't known. */
    playersOf(g) {
        return playersLabel(this.counts?.[g?.id]?.players);
    }

    /** The player counts arrived: the cartridge, the preview and the sleeve show them. */
    countsChanged() {
        for (const v of this.stack) v.countsChanged?.();
        if (this.sleeveGame) this.renderSleeve(this.sleeveGame);
    }

    /** Something changed in Messages: the unread count in the status bar and on the home menu. */
    messagesChanged() {
        this.updateStatus();
        const home = this.stack[0];
        if (!home?.items) return;
        const i = home.items.findIndex((x) => x.label === 'Messages');
        const meta = home.row?.(i)?.querySelector('.r-meta');
        const un = this.messenger.unreadTotal();
        if (meta) meta.textContent = un ? `${un} new` : '';
        else if (home.row?.(i) && un) home.refresh();
        home.row?.(i)?.classList.toggle('has-unread', !!un);
        // a friend asked for something at the bar: the Lounge row says so
        const li = home.items.findIndex((x) => x.label === 'Lounge');
        const lmeta = home.row?.(li)?.querySelector('.r-meta');
        const asks = pendingOrders().length;
        if (lmeta) lmeta.textContent = asks ? `${asks} 🍹` : '';
        else if (home.row?.(li) && asks) home.refresh();
    }

    /** A banner slides down from the status bar: who it's from and what they said. Tap it to reply. */
    notify({ id, name, text, img, px }) {
        if (this.launching) return;
        const N = $('notif');
        N.dataset.id = id;
        N.innerHTML = `<i class="av${px ? ' px' : ''}" style="background-image:url('${img}')" aria-hidden="true"></i><span class="nt-body"><b>${esc(name)}</b><span>${esc(text)}</span></span><span class="nt-time">now</span>`;
        N.hidden = false;
        N.classList.remove('on');
        void N.offsetWidth;
        N.classList.add('on');
        sfx.msg();
        this.buzz([12, 60, 12]);
        const led = $('led');
        led.classList.remove('msg');
        void led.offsetWidth;
        led.classList.add('msg');
        this.say(`New message from ${name}: ${text}`);
        clearTimeout(this.notifT);
        this.notifT = setTimeout(() => this.hideNotif(), 4600);
    }

    hideNotif() {
        const N = $('notif');
        N.classList.remove('on');
        clearTimeout(this.notifT);
        setTimeout(() => !N.classList.contains('on') && (N.hidden = true), 320);
    }

    openSearch(initial = '') {
        if (this.top.type === 'search') {
            if (initial) this.top.typeChar(initial);
            else this.top.input.focus();
            return;
        }
        this.push(new SearchView(this, { query: initial.toLowerCase(), all: ALL, genreText }));
    }

    toggleFav(g, row) {
        const on = this.store.toggleFav(g.id);
        sfx.fav(on);
        this.buzz(on ? [8, 50, 14] : 12);
        this.blink();
        this.toast(on ? `★ ${g.title} added to Favorites` : `☆ ${g.title} removed`);
        this.say(on ? `${g.title} added to favorites` : `${g.title} removed from favorites`);
        if (on) this.burst();
        if (row && !reduceMotion.matches) {
            row.classList.remove('pop');
            void row.offsetWidth;
            row.classList.add('pop');
        }
        this.favsChanged();
    }

    favsChanged() {
        for (const v of this.stack) v.favChanged();
        this.updateStatus();
        if (this.sleeveGame) this.renderSleeve(this.sleeveGame);
    }

    play(g) {
        if (this.launching) return;
        this.store.played(g.id);
        this.messenger?.onPlay(g);
        const url = playUrl(g);
        if (this.store.settings.newTab) {
            const w = window.open(url, '_blank');
            if (w) {
                try {
                    w.opener = null;
                } catch {
                    /* cross-origin */
                }
                sfx.select();
                this.toast(`▶ ${g.title} opened in a new tab`);
                return;
            }
        }
        this.launching = true;
        sfx.insert();
        this.buzz([14, 70, 24]);
        const cart = this.top.type === 'detail' ? this.top.el.querySelector('.cart') : null;
        cart?.classList.add('inserting');
        const quick = reduceMotion.matches;
        this.loadT = setTimeout(() => this.showLoad(g), cart && !quick ? 430 : 0);
        this.launchT = setTimeout(() => location.assign(url), quick ? 450 : 1700);
        this.say(`Loading ${g.title}`);
    }

    showLoad(g) {
        const L = $('load');
        const gen = genreOf(g);
        L.style.setProperty('--accent', gen.accent);
        L.querySelector('.ld-icon').innerHTML = gameIconHTML(g, 192);
        L.querySelector('.ld-title').textContent = g.title;
        L.querySelector('.ld-sub').textContent = `${gen.emoji} ${gen.short} · No.${String(gameNo(g)).padStart(3, '0')}`;
        L.querySelector('.ld-word').textContent = 'Loading';
        L.hidden = false;
        L.classList.remove('go');
        void L.offsetWidth;
        L.classList.add('go');
        this.device.classList.add('busy');
        sfx.boot();
    }

    endLaunch() {
        this.launching = false;
        clearTimeout(this.loadT);
        clearTimeout(this.launchT);
        $('load').hidden = true;
        this.device.classList.remove('busy');
        this.top?.el.querySelector('.cart.inserting')?.classList.remove('inserting');
    }

    /** Spin a reel of cartridges and land on one at random. */
    shuffle() {
        if (this.busy) return;
        const pick = ALL[Math.floor(Math.random() * ALL.length)];
        const open = () => this.openGame(NEWEST, NEWEST.indexOf(pick));
        if (reduceMotion.matches) return open();
        this.busy = true;
        const R = $('reel');
        R.hidden = false;
        const pool = [...shuffled(ALL.filter((g) => g !== pick)).slice(0, 11), pick];
        let i = 0;
        const step = () => {
            const g = pool[i];
            R.style.setProperty('--accent', genreOf(g).accent);
            R.innerHTML = `<div class="reel-card${i === pool.length - 1 ? ' land' : ''}"><div class="reel-art">${gameArt(g)}</div><p>${esc(g.title)}</p></div><p class="reel-label">Shuffling…</p>`;
            sfx.reel(i);
            this.blink();
            i++;
            if (i < pool.length) setTimeout(step, 34 + i * i * 1.1);
            else {
                sfx.fav(true);
                setTimeout(() => {
                    R.hidden = true;
                    this.busy = false;
                    open();
                }, 620);
            }
        };
        step();
    }

    // ------------------------------------------------------------ focus: backdrop + sleeve

    focusGame(g) {
        if (!g || this.focused === g) return;
        this.focused = g;
        clearTimeout(this.focusT);
        this.focusT = setTimeout(() => this.paintFocus(g), 150);
    }

    paintFocus(g) {
        if (!wide.matches) return;
        const amb = $('ambient');
        if (amb.lastElementChild?.dataset.id !== g.id) {
            const layer = document.createElement('div');
            layer.className = 'amb';
            layer.dataset.id = g.id;
            layer.style.backgroundImage = `url("${thumbUrl(g)}")`;
            layer.style.setProperty('--accent', genreOf(g).accent);
            amb.append(layer);
            requestAnimationFrame(() => requestAnimationFrame(() => layer.classList.add('on')));
            while (amb.children.length > 2) amb.firstElementChild.remove();
        }
        this.renderSleeve(g);
    }

    renderSleeve(g) {
        const S = $('sleeve');
        if (getComputedStyle(S).display === 'none') return;
        const same = this.sleeveGame === g;
        this.sleeveGame = g;
        const gen = genreOf(g);
        const fav = this.store.isFav(g.id);
        S.style.setProperty('--accent', gen.accent);
        S.style.setProperty('--accent2', gen.accent2);
        S.innerHTML = `
            <article class="sl-case${same ? '' : ' fresh'}" aria-label="${esc(g.title)}">
                <div class="sl-spine" aria-hidden="true"><span>POCKET GARDEN</span><b>No.${String(gameNo(g)).padStart(3, '0')}</b></div>
                <div class="sl-front">
                    <figure class="sl-art">${gameArt(g)}<span class="sl-badge">${gen.emoji} ${esc(gen.short)}</span></figure>
                    <div class="sl-body">
                        <p class="sl-kicker">${esc(gen.name)}</p>
                        <h2>${esc(g.title)}</h2>
                        <p class="sl-meta">${g.version ? `Version ${esc(g.version)} · ` : ''}${esc(g.id)}${this.playersOf(g) ? ` · 👥 ${esc(this.playersOf(g))}` : ''}</p>
                        <div class="sl-tags">${g.tags.map((t) => `<span class="tag">${t.emoji} ${esc(t.label)}</span>`).join('')}</div>
                        <p class="sl-desc">${esc(excerpt(g.description, 360))}</p>
                        <div class="sl-actions">
                            <a class="sl-play" href="${esc(playUrl(g))}">▶ Play</a>
                            <button type="button" class="sl-star${fav ? ' on' : ''}" aria-pressed="${fav}">${fav ? '★ Favorite' : '☆ Favorite'}</button>
                            <button type="button" class="sl-open">Cartridge</button>
                        </div>
                    </div>
                </div>
            </article>`;
    }

    // ------------------------------------------------------------ menus

    favGames() {
        return [...this.store.favs]
            .reverse()
            .map((id) => byId.get(id))
            .filter(Boolean);
    }

    recentGames() {
        return this.store.recent.map((r) => byId.get(r.id)).filter(Boolean);
    }

    /**
     * js/updates.json says when each game was added and when its version last
     * changed (dev/make-updates.mjs reads it from git; the Pages deploy
     * rebuilds it on every push). Without it the menu just says so.
     */
    loadUpdates() {
        fetch('../js/updates.json', { cache: 'no-cache' })
            .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
            .then((d) => (d && typeof d.games === 'object' ? d.games : {}))
            .catch(() => ({}))
            .then((games) => {
                this.updates = games ?? {};
                this.updatesChanged();
                this.messenger.gotUpdates(this.updates);
            });
    }

    /** Recently Updated (and the main menu's preview of it) follow js/updates.json. */
    updatesChanged() {
        for (const v of this.stack) if (v.updatesDriven) v.refresh();
    }

    /** How many players each game has had: the cache is an hour old at most (lib/core/stats.js). */
    refreshCounts() {
        playerCounts().then((c) => {
            const wasLoading = this.countsLoading;
            this.countsLoading = false;
            if (!wasLoading && JSON.stringify(c) === JSON.stringify(this.counts)) return;
            this.counts = c;
            this.countsChanged();
        });
    }

    /**
     * A newer js/gamedata.js (./live.js): fill the collection in place and
     * refresh the screens. Returns { added, removed, updated (new version), changed (anything) }.
     */
    setGames(list) {
        const before = new Map(ALL.map((g) => [g.id, g]));
        const next = list.filter((g) => g && g.id && g.folder);
        const diff = { added: [], removed: [], updated: [], changed: [] };
        for (const g of next) {
            const old = before.get(g.id);
            if (!old) diff.added.push(g);
            else if (JSON.stringify(old) !== JSON.stringify(g)) {
                diff.changed.push(g);
                if ((old.version || '') !== (g.version || '')) diff.updated.push(g);
            }
        }
        const ids = new Set(next.map((g) => g.id));
        for (const g of ALL) if (!ids.has(g.id)) diff.removed.push(g);
        if (!diff.added.length && !diff.removed.length && !diff.changed.length) return diff;
        fillCollection(next);
        this.store.ids = new Set(ALL.map((g) => g.id));
        this.store.reload();
        $('model').textContent = `PG-${ALL.length}`;
        const bootCount = $('boot-count');
        if (bootCount) bootCount.textContent = ALL.length;
        for (const v of this.stack) if (v instanceof ListView) v.refresh();
        if (this.sleeveGame) this.renderSleeve(byId.get(this.sleeveGame.id) || this.sleeveGame);
        return diff;
    }

    /** A newer Pocket Garden is on the site: the main menu and About offer it. */
    consoleUpdateReady(version) {
        this.toast(`⬆️ Pocket Garden v${version} is ready`);
        this.stack[0]?.refresh();
        for (const v of this.stack) if (v.title === 'About') v.refresh();
    }

    applyConsoleUpdate() {
        if (!this.live?.ready) return this.deny();
        this.toast(`⬆️ Updating to v${this.live.ready}…`);
        this.live.apply();
    }

    /** The most recently updated (or added) games, newest first. */
    updatedGames(n = UPDATED_COUNT) {
        return Object.entries(this.updates ?? {})
            .map(([id, u]) => ({ g: byId.get(id), t: Date.parse(u?.updated), isNew: !!u && u.added === u.updated }))
            .filter((x) => x.g && Number.isFinite(x.t))
            .sort((a, b) => b.t - a.t || gameNo(b.g) - gameNo(a.g))
            .slice(0, n);
    }

    homeView() {
        const home = new ListView(this, {
            title: 'Pocket Garden',
            preview: 'hero',
            favDriven: true,
            onPlay: () => {
                const last = this.recentGames()[0];
                if (last) {
                    this.toast(`▶ Resuming ${last.title}`);
                    this.play(last);
                } else this.shuffle();
            },
            getItems: () => {
                const favs = this.favGames();
                const recent = this.recentGames();
                const updated = this.updatedGames();
                return [
                    // a newer console is on the site (./live.js)
                    this.live?.ready
                        ? {
                              label: 'Update Pocket Garden',
                              icon: ICONS.install,
                              meta: `v${this.live.ready}`,
                              chev: false,
                              say: `Pocket Garden version ${this.live.ready} is ready. Select to update`,
                              hero: { glyph: ICONS.install, caption: `v${CONSOLE_VERSION} → v${this.live.ready}: restart to update` },
                              action: () => this.applyConsoleUpdate(),
                          }
                        : null,
                    {
                        label: 'All Games',
                        icon: ICONS.all,
                        meta: ALL.length,
                        hero: { pool: () => shuffled(ALL).slice(0, 14), caption: `${ALL.length} games, A to Z` },
                        action: () => this.push(this.gamesList('All Games', ALPHA, { az: true })),
                    },
                    (() => {
                        const m = this.messenger;
                        const un = m.unreadTotal();
                        const reqs = m.state.requests.length;
                        const latest = m.friendIds().sort((a, b) => (m.friend(b).last || 0) - (m.friend(a).last || 0))[0];
                        return {
                            label: 'Messages',
                            icon: ICONS.chat,
                            meta: un ? `${un} new` : '',
                            say: `Messages${un ? `, ${un} unread` : ''}${reqs ? `, ${reqs} friend request${reqs === 1 ? '' : 's'}` : ''}`,
                            hero: {
                                glyph: latest ? m.avatarHTML(latest, { tiny: false, cls: 'big' }) : ICONS.chat,
                                caption: reqs ? `📳 ${reqs} friend request${reqs === 1 ? '' : 's'}` : un ? `${un} unread · ${m.friendIds().length} friends` : `${m.friendIds().length} friend${m.friendIds().length === 1 ? '' : 's'} · play games to meet more`,
                            },
                            action: () => this.openMessages(),
                        };
                    })(),
                    (() => {
                        const asks = pendingOrders();
                        return {
                            label: 'Lounge',
                            icon: ICONS.lounge,
                            meta: asks.length ? `${asks.length} 🍹` : '',
                            say: `Lounge${asks.length ? `, ${asks.length} friend${asks.length === 1 ? '' : 's'} waiting at the bar` : ''}`,
                            hero: { glyph: '<span class="lg-hero" aria-hidden="true"></span>', caption: loungeCaption(this.messenger) },
                            action: () => this.openLounge(),
                        };
                    })(),
                    {
                        label: 'Popular Games',
                        icon: ICONS.popular,
                        hero: { pool: () => this.popularGames().slice(0, 8), glyph: ICONS.popular, caption: 'Most plays of all time' },
                        action: () => this.push(this.popularView()),
                    },
                    {
                        label: 'New Arrivals',
                        icon: ICONS.new,
                        hero: { pool: () => NEWEST.slice(0, 8), caption: 'Newest games first' },
                        action: () => this.push(this.gamesList('New Arrivals', NEWEST)),
                    },
                    {
                        label: 'Recently Updated',
                        icon: ICONS.updated,
                        hero: {
                            pool: () => updated.slice(0, 8).map((x) => x.g),
                            glyph: ICONS.updated,
                            caption: updated.length ? `Latest: ${updated[0].g.title}${updated[0].g.version ? ` v${updated[0].g.version}` : ''}` : 'Fresh versions, newest first',
                        },
                        action: () => this.push(this.updatedView()),
                    },
                    {
                        label: 'Genres',
                        icon: ICONS.genres,
                        meta: GENRE_GROUPS.length,
                        hero: { pool: () => GENRE_GROUPS.map((x) => x.games[0]), caption: GENRE_GROUPS.map((x) => x.genre.emoji).join(' ') },
                        action: () => this.push(this.genresView()),
                    },
                    {
                        label: 'Favorites',
                        icon: ICONS.fav,
                        meta: favs.length,
                        hero: { pool: () => favs, glyph: ICONS.fav, caption: favs.length ? 'Shared with the Garden' : 'Hold ● on a game to star it' },
                        action: () => this.push(this.favoritesView()),
                    },
                    {
                        label: 'Music', icon: '♫', meta: '97 tracks',
                        hero: { glyph: '♫', caption: 'Music from across the Garden' },
                        action: () => this.push(new ListView(this, { title: 'Music', preview: 'hero', getItems: () => musicMenu(this, ALL) })),
                    },
                    (() => {
                        const m = currentMem();
                        return {
                            label: 'Dragonfly',
                            icon: ICONS.dragonfly,
                            meta: m?.met && m.full < 0.15 ? '!' : '',
                            say: m?.met ? `Dragonfly: ${petCaption()}` : 'Dragonfly, waiting on the dock',
                            hero: { glyph: petGlyph(this), caption: petCaption() },
                            action: () => this.openPet(),
                        };
                    })(),
                    {
                        label: 'Recently Played',
                        icon: ICONS.recent,
                        meta: recent.length || '',
                        hero: { pool: () => recent.slice(0, 8), glyph: ICONS.recent, caption: recent.length ? `Last: ${recent[0].title}` : 'Nothing played yet' },
                        action: () => this.push(this.recentView()),
                    },
                    {
                        label: 'Cover Flow',
                        icon: ICONS.cover,
                        hero: { pool: () => shuffled(ALL).slice(0, 10), caption: 'Flip through the box art' },
                        action: () => this.push(new CoverFlowView(this, { list: [...ALPHA], index: 0 })),
                    },
                    { label: 'Search', icon: ICONS.search, hero: { glyph: ICONS.search, caption: 'By title or description' }, action: () => this.openSearch('') },
                    { label: 'Shuffle', icon: ICONS.shuffle, chev: false, hero: { glyph: ICONS.shuffle, caption: 'Let the console pick' }, action: () => this.shuffle() },
                    this.canInstall()
                        ? { label: 'Install App', icon: ICONS.install, chev: false, hero: { glyph: ICONS.install, caption: 'Keep it on your home screen' }, action: () => this.install() }
                        : null,
                    {
                        label: 'Cloud',
                        icon: ICONS.cloud,
                        meta: this.cloud.signedIn ? 'On' : '',
                        say: this.cloud.signedIn ? `Cloud, signed in as ${this.cloud.email}` : 'Cloud, sign in to back up',
                        hero: { glyph: ICONS.cloud, caption: this.cloud.signedIn ? `Backed up as ${this.cloud.email}` : 'Sign in to back up your Garden and saves' },
                        action: () => this.openCloud(),
                    },
                    { label: 'Settings', icon: ICONS.settings, hero: { glyph: ICONS.settings, caption: 'Shell, screen and sound' }, action: () => this.push(this.settingsView()) },
                    { label: 'About', icon: ICONS.about, hero: { glyph: ICONS.about, caption: `Firmware ${CONSOLE_VERSION}` }, action: () => this.push(this.aboutView()) },
                ].filter(Boolean);
            },
        });
        home.updatesDriven = true;
        home.countsDriven = true;
        return home;
    }

    gamesList(title, list, { az = false } = {}) {
        return new ListView(this, { title, preview: 'game', az, getItems: () => list.map((g) => ({ game: g })) });
    }

    genresView() {
        return new ListView(this, {
            title: 'Genres',
            preview: 'hero',
            getItems: () => GENRE_GROUPS.map(({ genre, games: list }) => ({
                label: genre.short,
                say: `${genre.short}, ${list.length} games`,
                icon: `<span class="emo">${genre.emoji}</span>`,
                meta: list.length,
                accent: genre.accent,
                hero: { pool: () => list.slice(0, 10), caption: genre.name },
                action: () => this.push(new ListView(this, { title: genre.short, preview: 'game', getItems: () => NEWEST.filter((g) => genreOf(g).id === genre.id).map((g) => ({ game: g })) })),
            })),
        });
    }

    favoritesView() {
        return new ListView(this, {
            title: 'Favorites',
            preview: 'game',
            favDriven: true,
            getItems: () => this.favGames().map((g) => ({ game: g })),
            empty: `<div class="empty-art">${ICONS.fav}</div><p><b>No favorites yet.</b></p><p>Hold the center button, long-press a game, or press F to star it. Stars are shared with the Garden of Games.</p>`,
        });
    }

    popularGames() {
        // Stable sort keeps ties alphabetical and excludes stats for unlisted games.
        return ALPHA.filter((g) => this.counts[g.id]?.plays > 0)
            .sort((a, b) => this.counts[b.id].plays - this.counts[a.id].plays);
    }

    popularView() {
        const view = new ListView(this, {
            title: 'Popular Games',
            preview: 'game',
            getItems: () => {
                view.empty = this.countsLoading
                    ? '<p>Loading play counts…</p>'
                    : `<div class="empty-art">${ICONS.popular}</div><p><b>Play counts unavailable.</b></p><p>Try again later or browse All Games.</p>`;
                return this.popularGames().map((game) => {
                    const plays = this.counts[game.id].plays;
                    return { game, meta: `${plays.toLocaleString()} ${plays === 1 ? 'play' : 'plays'}` };
                });
            },
        });
        view.countsDriven = true;
        return view;
    }

    recentView() {
        return new ListView(this, {
            title: 'Recently Played',
            preview: 'game',
            getItems: () => this.store.recent.filter((r) => byId.has(r.id)).map((r) => ({ game: byId.get(r.id), meta: timeAgo(r.t) })),
            empty: `<div class="empty-art">${ICONS.recent}</div><p><b>Nothing played yet.</b></p><p>Games you start from the console show up here, newest first.</p>`,
        });
    }

    updatedView() {
        const view = new ListView(this, {
            title: 'Recently Updated',
            preview: 'game',
            getItems: () => {
                view.empty = this.updates
                    ? `<div class="empty-art">${ICONS.updated}</div><p><b>No update dates here.</b></p><p>The list of when each game changed (js/updates.json) didn't load. New Arrivals still has the newest games.</p>`
                    : '<p>Loading…</p>';
                return this.updatedGames().map(({ g, t, isNew }) => {
                    const what = isNew ? 'New' : 'Updated';
                    const v = g.version ? ` v${g.version}` : '';
                    return { game: g, subHTML: esc(`${what}${v}`), meta: timeAgo(t), say: `${g.title}, ${what.toLowerCase()}${v ? `, version ${g.version}` : ''}, ${timeAgo(t)}` };
                });
            },
        });
        view.updatesDriven = true;
        return view;
    }

    settingsView() {
        const s = this.store.settings;
        let view;
        const cycle = (key, opts) => (dir) => {
            const i = Math.max(0, opts.findIndex((o) => o[0] === s[key]));
            this.store.set(key, opts[(i + dir + opts.length) % opts.length][0]);
            this.applySettings();
            sfx.toggle();
            view.refresh();
            this.say(`${key}: ${opts.find((o) => o[0] === s[key])[1]}`);
        };
        const flip = (key, label) => () => {
            this.store.set(key, !s[key]);
            this.applySettings();
            sfx.toggle();
            view.refresh();
            this.say(`${label} ${s[key] ? 'on' : 'off'}`);
        };
        view = new ListView(this, {
            title: 'Settings',
            getItems: () =>
                [
                    { label: 'Click sound', icon: ICONS.sound, meta: s.sound ? 'On' : 'Off', cycle: flip('sound', 'Click sound') },
                    'vibrate' in navigator ? { label: 'Haptics', icon: ICONS.haptics, meta: s.haptics ? 'On' : 'Off', cycle: flip('haptics', 'Haptics') } : null,
                    { label: 'Shell', icon: ICONS.shell, meta: SHELLS.find((x) => x[0] === s.shell)?.[1] ?? 'Mint', cycle: cycle('shell', SHELLS) },
                    { label: 'Screen', icon: ICONS.screen, meta: GLOWS.find((x) => x[0] === s.glow)?.[1] ?? 'Mint glow', cycle: cycle('glow', GLOWS) },
                    { label: 'Open games', icon: ICONS.tab, meta: s.newTab ? 'New tab' : 'This tab', cycle: flip('newTab', 'Open games in a new tab') },
                    {
                        label: 'Messages',
                        icon: ICONS.chat,
                        meta: this.messenger.frequency()[1],
                        cycle: (dir) => {
                            const i = FREQ.findIndex((f) => f[0] === this.messenger.state.freq);
                            const f = FREQ[(Math.max(0, i) + dir + FREQ.length) % FREQ.length];
                            this.messenger.setFreq(f[0]);
                            sfx.toggle();
                            view.refresh();
                            this.say(`Messages: ${f[1]}`);
                        },
                    },
                    { label: 'Cloud backup', icon: ICONS.cloud, meta: this.cloud.signedIn ? 'On' : 'Off', action: () => this.openCloud() },
                    { label: 'Your name', icon: ICONS.person, meta: this.messenger.state.me || 'friend', action: () => this.push(new NameView(this, { m: this.messenger })) },
                    {
                        label: 'Install as an app',
                        icon: ICONS.install,
                        meta: standalone() ? 'Installed' : this.canInstall() ? 'Ready' : 'How?',
                        chev: false,
                        action: () => this.install(),
                    },
                    {
                        label: 'Clear play history',
                        icon: ICONS.trash,
                        meta: `${this.store.recent.length}`,
                        chev: false,
                        action: () => {
                            if (!this.store.recent.length) return this.deny();
                            this.store.clearRecent();
                            this.toast('Play history cleared');
                            view.refresh();
                        },
                    },
                ].filter(Boolean),
        });
        return view;
    }

    aboutView() {
        return new ListView(this, {
            title: 'About',
            getItems: () => [
                this.live?.ready
                    ? { label: 'Pocket Garden', icon: ICONS.chip, meta: `v${CONSOLE_VERSION} → v${this.live.ready}`, chev: false, say: `Pocket Garden version ${this.live.ready} is ready. Select to update`, action: () => this.applyConsoleUpdate() }
                    : { label: 'Pocket Garden', icon: ICONS.chip, meta: `v${CONSOLE_VERSION}`, chev: false, action: () => this.toast('Vanilla HTML, CSS and JS. No cartridges were harmed.') },
                { label: 'Games', icon: ICONS.all, meta: ALL.length, action: () => this.push(this.gamesList('All Games', ALPHA, { az: true })) },
                { label: 'Newest', icon: ICONS.new, meta: NEWEST[0]?.title, action: () => this.openGame(NEWEST, 0) },
                { label: 'Controls', icon: ICONS.keys, action: () => this.push(this.helpView()) },
                { label: 'Walk the Garden', icon: ICONS.garden, href: '../index.html' },
                { label: 'Classic list', icon: ICONS.list, href: '../classic.html' },
                { label: 'About Andrew', icon: ICONS.person, href: 'https://linktr.ee/triptych', ext: true },
            ],
        });
    }

    installHelpView() {
        const ua = navigator.userAgent;
        const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
        const android = /Android/.test(ua);
        const here = ios
            ? 'Tap the <b>Share</b> button, then <b>Add to Home Screen</b>.'
            : android
              ? 'Open the browser menu (<b>⋮</b>) and choose <b>Install app</b> or <b>Add to Home screen</b>.'
              : 'Look for the <b>install</b> icon at the right end of the address bar, or open the browser menu and choose <b>Install</b>.';
        return new TextView(this, {
            title: 'Install',
            html: `
                <h3>Pocket Garden as an app</h3>
                <p>Installed, it opens in its own window from your home screen, dock or start menu, with no address bar, and it starts even when you are offline.</p>
                <h3>On this device</h3>
                <p>${here}</p>
                <h3>Elsewhere</h3>
                <ul>
                    <li><b>iPhone and iPad</b> (Safari): Share, then Add to Home Screen.</li>
                    <li><b>Android</b> (Chrome, Edge, Samsung Internet, Firefox): browser menu, then Install app.</li>
                    <li><b>Chrome and Edge</b> on a computer: the install icon in the address bar, or the menu.</li>
                    <li><b>Safari</b> on a Mac: File, then Add to Dock.</li>
                    <li>Firefox on a computer can't install sites; it works as a page there.</li>
                </ul>`,
        });
    }

    helpView() {
        return new TextView(this, {
            title: 'Controls',
            html: `
                <h3>Click wheel</h3>
                <ul>
                    <li><b>Turn</b> the ring to scroll. Spin fast to fly through long lists.</li>
                    <li><b>●</b> center selects. <b>Hold ●</b> to star or unstar a game.</li>
                    <li><b>MENU</b> goes back. <b>⏮ ⏭</b> page through lists or flip cartridges.</li>
                    <li><b>⏯</b> plays the highlighted game. On the main menu it resumes your last game.</li>
                </ul>
                <h3>Touch</h3>
                <ul>
                    <li>Tap a row to open it, scroll lists with your finger.</li>
                    <li>Long-press a game to star it.</li>
                    <li>Swipe right to go back. On a cartridge, swipe to flip to the next one.</li>
                    <li>In Cover Flow, drag or fling the covers and tap the middle one.</li>
                </ul>
                <h3>Keyboard</h3>
                <ul>
                    <li><kbd>↑</kbd> <kbd>↓</kbd> scroll · <kbd>Enter</kbd> or <kbd>→</kbd> select · <kbd>Esc</kbd> or <kbd>←</kbd> back</li>
                    <li><kbd>Space</kbd> play · <kbd>F</kbd> star · <kbd>PgUp</kbd> <kbd>PgDn</kbd> page</li>
                    <li>Start typing anywhere to search titles and descriptions (in a chat, typing writes a message); <kbd>/</kbd> opens search.</li>
                </ul>
                <h3>Favorites</h3>
                <p>Your stars are the same ones the Garden of Games uses, so a game starred on the island is starred here too.</p>
                <h3>Messages</h3>
                <p>Every game you play adds its character to your address book, and they text you: tips, chatter, how your save is doing, and news when their game is updated. Pick a quick reply with the wheel and <b>●</b>, or type. Hold <b>●</b> in a chat to send a heart. When a new game arrives, its character calls with a friend request and the handheld shakes. <b>Settings → Messages</b> sets how chatty they are.</p>
                <h3>Lounge</h3>
                <p>The characters of the games you have played (or have a save in) hang out in a little bar, and you are the bartender. Walk with the arrow keys or WASD, or tap the floor; turn the wheel to pick someone and press <b>●</b> to go over and talk. When someone at the bar has an order bubble, take it, then make it: pick the ingredients off the shelf in order and stop the needle in the gold. Serving a friend grows your hearts with them, more for their favourite, more again when they asked for it in Messages. Later they text to say thanks, and now and then a friend texts to ask for something, with a button that brings you to the bar.</p>
                <h3>Dragonfly</h3>
                <p>Once you have met the dragonfly on the Garden's dock, it lives here too (the dragonfly pressed into the shell opens it). Feed it, play with it and pet it (hold <b>●</b>, or tap it); it remembers on the island. <b>Places</b> lists where you have been together: pick one and it flies you there.</p>`,
        });
    }

    // ------------------------------------------------------------ settings, boot, battery

    applySettings() {
        const s = this.store.settings;
        this.device.dataset.shell = SHELLS.some((x) => x[0] === s.shell) ? s.shell : 'mint';
        this.device.dataset.glow = GLOWS.some((x) => x[0] === s.glow) ? s.glow : 'mint';
        setSound(s.sound);
        const meta = document.querySelector('meta[name="theme-color"]');
        if (meta) meta.content = matchMedia('(max-width: 560px)').matches ? SHELLS.find((x) => x[0] === this.device.dataset.shell)[2] : '#141719';
    }

    boot(show) {
        const B = $('boot');
        this.device.classList.add('on');
        if (!show || reduceMotion.matches) {
            B.remove();
            return;
        }
        B.classList.add('run');
        this.bootT = setTimeout(() => this.skipBoot(), 2100);
    }

    skipBoot() {
        const B = $('boot');
        if (!B || B.dataset.gone) return;
        B.dataset.gone = '1';
        clearTimeout(this.bootT);
        B.classList.add('gone');
        setTimeout(() => B.remove(), 420);
    }

    initBattery() {
        const el = $('battery');
        el.style.setProperty('--lvl', '0.92');
        navigator
            .getBattery?.()
            .then((b) => {
                const upd = () => {
                    el.style.setProperty('--lvl', String(b.level));
                    el.classList.toggle('charging', b.charging);
                    el.classList.toggle('low', b.level < 0.2 && !b.charging);
                };
                upd();
                b.addEventListener('levelchange', upd);
                b.addEventListener('chargingchange', upd);
            })
            .catch(() => {});
    }
}

const app = new App();
// handy for the browser test and for poking around in the console
window.pocketGarden = app;
