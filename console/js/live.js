// Live: the handheld keeps itself current while it is open. An installed
// Pocket Garden can sit open on a phone for days, so every few minutes (and
// when it comes back to the front) it asks the site what has changed:
//
//   ../js/gamedata.js   new games, removed games and new versions: the lists,
//                       genres, search and cartridges take them in place, a new
//                       game rings with a friend request, a friend's updated game
//                       texts you the news (Messenger.gotUpdates)
//   ../js/updates.json  when each game was added and last changed (Recently Updated)
//   lounge-cast.json    who has a walking sprite in the Lounge
//   avatar.json         a character's words and picture: re-read for new and
//                       changed games, stand-ins (no avatar yet) and, a few at a
//                       time, every friend, so a repainted avatar shows up too
//   js/main.js          the console's own version: a newer Pocket Garden is
//                       offered on the main menu and in About, and applied by
//                       itself after the handheld has been put away for a while
//
// Every request revalidates (cache: 'no-cache'), so an unchanged file costs a
// 304. Nothing is asked while the page is hidden, offline or launching a game.

/** How often it looks while the handheld is in front. */
export const POLL_MS = 10 * 60 * 1000;
/** Back in front after at least this long: look straight away. */
const RETURN_MS = 3 * 60 * 1000;
/** Put away at least this long with a newer console waiting: it updates on return. */
const APPLY_AFTER_HIDDEN_MS = 15 * 60 * 1000;
/** Friends' avatars re-read per check, in turn. */
const AVATAR_SWEEP = 4;
const RELOADED_KEY = 'console.live.reloadedFor';

const fresh = (url) => fetch(url, { cache: 'no-cache' }).then((r) => (r.ok ? r.text() : Promise.reject(new Error(`${r.status} ${url}`))));
const json = (text) => {
    try {
        return JSON.parse(text);
    } catch {
        return null;
    }
};

/** The games array out of a copy of js/gamedata.js (an ES module), without the browser's module cache. */
async function importGames(src) {
    const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
    try {
        const mod = await import(/* @vite-ignore */ url);
        return Array.isArray(mod.default) ? mod.default : null;
    } finally {
        URL.revokeObjectURL(url);
    }
}

export class Live {
    constructor(app, { every = POLL_MS } = {}) {
        this.app = app;
        this.every = every;
        this.lastCheck = Date.now();
        this.hiddenAt = 0;
        this.busy = null;
        this.text = { games: null, updates: null, cast: null };
        this.sweep = 0;
        /** A newer console's version, once seen. */
        this.ready = null;
        this.checks = 0;
    }

    start() {
        this.schedule();
        addEventListener('visibilitychange', () => {
            if (document.hidden) {
                this.hiddenAt = Date.now();
                return;
            }
            const away = this.hiddenAt ? Date.now() - this.hiddenAt : 0;
            this.hiddenAt = 0;
            if (this.ready && away >= APPLY_AFTER_HIDDEN_MS && this.apply({ auto: true })) return;
            if (Date.now() - this.lastCheck >= RETURN_MS) this.check();
        });
        addEventListener('online', () => this.check());
    }

    schedule(ms = this.every) {
        clearTimeout(this.timer);
        this.timer = setTimeout(() => this.check().finally(() => this.schedule()), ms);
    }

    /** Ask the site what has changed. Resolves to what it found: { added, removed, updated, avatars, console }. */
    check() {
        if (this.busy) return this.busy;
        const a = this.app;
        if (document.hidden || a.launching || navigator.onLine === false) return Promise.resolve(null);
        this.lastCheck = Date.now();
        this.busy = this.run()
            .catch(() => null)
            .finally(() => (this.busy = null));
        return this.busy;
    }

    async run() {
        const a = this.app;
        const m = a.messenger;
        this.checks++;
        const [gamesSrc, updatesSrc, castSrc, mainSrc] = await Promise.all(
            ['../js/gamedata.js', '../js/updates.json', 'lounge-cast.json', 'js/main.js'].map((u) => fresh(u).catch(() => null)),
        );
        const found = { added: [], removed: [], updated: [], avatars: [], console: null };
        const recheck = new Set();

        // when each game changed: Recently Updated and the news
        let updatesMoved = false;
        if (updatesSrc && updatesSrc !== this.text.updates) {
            const d = json(updatesSrc);
            if (d && typeof d.games === 'object') {
                this.text.updates = updatesSrc;
                updatesMoved = JSON.stringify(d.games) !== JSON.stringify(a.updates ?? {});
                if (updatesMoved) a.updates = d.games;
            }
        }

        // the collection itself
        if (gamesSrc && gamesSrc !== this.text.games) {
            const list = await importGames(gamesSrc).catch(() => null);
            if (list) {
                this.text.games = gamesSrc;
                const diff = a.setGames(list);
                Object.assign(found, { added: diff.added, removed: diff.removed, updated: diff.updated });
                for (const g of [...diff.added, ...diff.changed]) recheck.add(g.id);
            }
        }

        // the Lounge's cast: who has a walking sprite
        if (castSrc && castSrc !== this.text.cast) {
            const c = json(castSrc);
            if (c && typeof c === 'object') {
                const old = a.loungeCast || {};
                this.text.cast = castSrc;
                for (const id of new Set([...Object.keys(old), ...Object.keys(c)])) {
                    if (JSON.stringify(old[id]) !== JSON.stringify(c[id])) recheck.add(id);
                }
                a.loungeCast = c;
                a.castReady = Promise.resolve(c);
            }
        }

        if (found.added.length || found.removed.length || found.updated.length || updatesMoved) {
            a.updatesChanged();
            m.gotUpdates(a.updates ?? {});
        }

        // characters: new and changed games, stand-ins waiting for their avatar, and a few friends in turn
        const known = [...m.avatars.keys()];
        for (const id of known) if (m.avatars.get(id)?.missing) recheck.add(id);
        const friends = m.friendIds();
        for (let i = 0; i < Math.min(AVATAR_SWEEP, friends.length); i++) recheck.add(friends[(this.sweep + i) % friends.length]);
        this.sweep = friends.length ? (this.sweep + AVATAR_SWEEP) % friends.length : 0;
        found.avatars = await m.recheck([...recheck].filter((id) => m.avatars.has(id)));

        // the console itself
        const v = mainSrc?.match(/CONSOLE_VERSION\s*=\s*['"]([^'"]+)['"]/)?.[1];
        if (v && v !== a.version && v !== this.ready) {
            this.ready = v;
            found.console = v;
            a.consoleUpdateReady(v);
        }

        a.refreshCounts?.();
        this.announce(found);
        return found;
    }

    /** One toast for what is new (the friend requests and news texts come from Messages). */
    announce({ added, updated, avatars }) {
        const a = this.app;
        let text = '';
        if (added.length === 1) text = `🆕 New game: ${added[0].title}`;
        else if (added.length > 1) text = `🆕 ${added.length} new games in the collection`;
        else if (updated.length === 1) text = `🛠️ ${updated[0].title} updated to v${updated[0].version}`;
        else if (updated.length > 1) text = `🛠️ ${updated.length} games were updated`;
        else if (avatars.length) text = `🖼️ ${avatars.length === 1 ? 'A friend has' : `${avatars.length} friends have`} a new look`;
        if (!text) return;
        a.toast(text);
        a.say(text.replace(/^\S+\s/, ''));
    }

    /**
     * Load the newer console: refresh its files in the browser's cache first, so
     * the reload doesn't get yesterday's scripts back. Once per version a
     * session, so a stale cache can't make it reload over and over.
     */
    apply({ auto = false } = {}) {
        if (!this.ready) return false;
        let done = null;
        try {
            done = sessionStorage.getItem(RELOADED_KEY);
        } catch {
            /* storage blocked */
        }
        if (auto && done === this.ready) return false;
        try {
            sessionStorage.setItem(RELOADED_KEY, this.ready);
        } catch {
            /* storage blocked */
        }
        const files = this.app.ownFiles().filter((u) => new URL(u, location.href).origin === location.origin);
        Promise.all(files.map((u) => fetch(u, { cache: 'reload' }).catch(() => null))).finally(() => location.reload());
        return true;
    }
}
