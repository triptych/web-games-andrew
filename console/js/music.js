// The console's cross game music library. Audio stays alive while the listener
// browses other screens; favorites, playlists, recents, and play counts live in local storage.
import tracks from '../music-library.json' with { type: 'json' };
import { ListView, gameArt } from './views.js';
import { ICONS } from './icons.js';
import { esc, timeAgo } from './util.js';
import { genreOf } from '../../garden/js/genres.js';

const FAVS = 'console.music.favorites';
const LISTS = 'console.music.playlists';
const RECENT = 'console.music.recent';
const PLAYS = 'console.music.plays';
const MAX_RECENT = 50;

const mem = new Map();
const read = (key, fallback) => {
    try {
        const v = localStorage.getItem(key);
        return v === null ? fallback : JSON.parse(v);
    } catch {
        return mem.has(key) ? mem.get(key) : fallback;
    }
};
const write = (key, value) => {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch {
        mem.set(key, value);
    }
};

let player;
let currentTrackId = null;
let playbackRequested = false;

function buildSongs(games) {
    const gameMap = new Map(games.map((g) => [g.folder, g]));
    return tracks
        .map((t, i) => ({ ...t, id: `${t.game}/${t.file}`, game: gameMap.get(t.game), title: t.title || t.file, index: i }))
        .filter((t) => t.game);
}

function readRecent(validIds) {
    const raw = read(RECENT, []);
    if (!Array.isArray(raw)) return [];
    const seen = new Set();
    const out = [];
    for (const x of raw) {
        if (!x || typeof x.id !== 'string' || !Number.isFinite(x.t)) continue;
        if (validIds && !validIds.has(x.id)) continue;
        if (seen.has(x.id)) continue;
        seen.add(x.id);
        out.push({ id: x.id, t: x.t });
    }
    return out;
}

function readPlays(validIds) {
    const raw = read(PLAYS, {});
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
    const out = {};
    for (const [id, count] of Object.entries(raw)) {
        if ((!validIds || validIds.has(id)) && Number.isFinite(count) && count > 0) {
            out[id] = Math.floor(count);
        }
    }
    return out;
}

function recordPlay(id) {
    const recent = [{ id, t: Date.now() }, ...readRecent().filter((r) => r.id !== id)].slice(0, MAX_RECENT);
    write(RECENT, recent);
    const plays = readPlays();
    plays[id] = (plays[id] || 0) + 1;
    write(PLAYS, plays);
}

function recentSongsList(byId, songIds) {
    return readRecent(songIds)
        .map((r) => {
            const s = byId.get(r.id);
            return s ? { ...s, playedAt: r.t } : null;
        })
        .filter(Boolean);
}

function mostPlayedSongsList(songs, songIds) {
    const plays = readPlays(songIds);
    const recentPos = new Map(readRecent(songIds).map((r, i) => [r.id, i]));
    return songs
        .filter((t) => (plays[t.id] || 0) > 0)
        .map((t) => ({ ...t, plays: plays[t.id] }))
        .sort((a, b) =>
            b.plays - a.plays ||
            (recentPos.get(a.id) ?? Infinity) - (recentPos.get(b.id) ?? Infinity) ||
            a.index - b.index,
        );
}

const pluralPlays = (n) => `${n} ${n === 1 ? 'play' : 'plays'}`;

const TITLES = { all: 'Game Music', game: 'Game Music', favorites: 'Starred Music', recent: 'Recently Played', most: 'Most Played' };
const EMPTIES = {
    all: '<div class="empty-art">♫</div><p><b>No music here yet.</b></p>',
    favorites: `<div class="empty-art">${ICONS.fav}</div><p><b>No starred songs yet.</b></p><p>Hold the center button or press F to star a song.</p>`,
    recent: `<div class="empty-art">${ICONS.recent}</div><p><b>No songs played yet.</b></p><p>Songs you play show up here, newest first.</p>`,
    most: `<div class="empty-art">${ICONS.play}</div><p><b>No songs played yet.</b></p><p>Play counts build up as you listen.</p>`,
    game: '<div class="empty-art">♫</div><p><b>No music for this game.</b></p>',
    playlist: `<div class="empty-art">${ICONS.list}</div><p><b>No songs in this playlist yet.</b></p><p>Play a song, then choose Add Playing Song to Playlist.</p>`,
};

export class MusicView extends ListView {
    constructor(app, games, mode = 'all', playlist = '') {
        const songs = buildSongs(games);
        const byId = new Map(songs.map((s) => [s.id, s]));
        const songIds = new Set(songs.map((s) => s.id));
        super(app, {
            title: mode === 'playlist' ? (playlist || 'Playlist') : mode === 'game' ? (games.find((g) => g.folder === playlist)?.title || 'Game Music') : (TITLES[mode] || 'Game Music'),
            preview: 'game',
            empty: EMPTIES[mode] || 'No music here yet.',
        });
        Object.assign(this, { songs, byId, songIds, mode, playlist });
        this.items = this.makeItems();
    }
    makeItems() {
        const favs = new Set(read(FAVS, []));
        let list = this.songs;
        if (this.mode === 'favorites') list = list.filter((t) => favs.has(t.id));
        else if (this.mode === 'playlist') {
            const ids = new Set(read(LISTS, {})[this.playlist] || []);
            list = list.filter((t) => ids.has(t.id));
        }
        else if (this.mode === 'game') list = list.filter((t) => t.game.folder === this.playlist);
        else if (this.mode === 'recent') list = recentSongsList(this.byId, this.songIds);
        else if (this.mode === 'most') list = mostPlayedSongsList(this.songs, this.songIds);

        return list.map((t) => {
            const meta =
                this.mode === 'recent' ? timeAgo(t.playedAt)
                : this.mode === 'most' ? pluralPlays(t.plays)
                : '';
            const say = meta ? `${t.title}, ${t.game.title}, ${meta}` : `${t.title}, ${t.game.title}`;
            return {
                game: t.game,
                track: t,
                label: t.title,
                labelHTML: `${esc(t.title)}${favs.has(t.id) ? ' <span class="music-star">★</span>' : ''}`,
                subHTML: `<span>${esc(t.game.title)}</span>`,
                meta,
                say,
                action: () => this.play(t),
            };
        });
    }
    play(t) {
        if (!player) player = new Audio();
        const src = new URL(`../../${t.game.folder}/audio/${t.file}`, import.meta.url);
        const pausing = currentTrackId === t.id && playbackRequested;
        if (pausing) {
            playbackRequested = false;
            player.pause();
        }
        else {
            currentTrackId = t.id;
            playbackRequested = true;
            player.src = src.href;
            player.loop = true;
            player.play()
                .then(() => {
                    recordPlay(t.id);
                    this.syncPlayedRow(t);
                    if (this.app.top !== this && this.app.top?.title === 'Music') this.app.top.refresh();
                    this.app.messenger?.musicBoost(t.game.id);
                })
                .catch((error) => {
                    // Switching tracks aborts the previous pending play request.
                    if (error?.name !== 'AbortError') {
                        if (currentTrackId === t.id) playbackRequested = false;
                        this.app.toast('Tap play to start audio');
                    }
                });
        }
        this.app.toast(`${pausing ? 'Paused' : 'Playing'} · ${t.game.title}: ${t.title}`);
        this.app.say(`${pausing ? 'Paused' : 'Playing'} ${t.title} from ${t.game.title}`);
        this.renderPreview();
    }
    syncPlayedRow(t) {
        if (this.mode !== 'most' && this.mode !== 'recent') return;
        const idx = this.items.findIndex((it) => it.track?.id === t.id);
        if (idx < 0) return;
        const meta = this.mode === 'most' ? pluralPlays(readPlays(this.songIds)[t.id] || 1) : 'just now';
        this.items[idx].meta = meta;
        this.items[idx].say = `${t.title}, ${t.game.title}, ${meta}`;
        const metaEl = this.row(idx)?.querySelector('.r-meta');
        if (metaEl) metaEl.textContent = meta;
    }
    renderPreview() {
        const playing = player && !player.paused ? this.songs.find((t) => new URL(`../../${t.game.folder}/audio/${t.file}`, import.meta.url).href === player.src) : null;
        if (playing && this.pvEl) {
            // Preview follows the playing song even when it is outside the current filter.
            const g = playing.game;
            this.pvEl.style.setProperty('--accent', genreOf(g).accent);
            this.pvEl.innerHTML = `<figure class="pv-art">${gameArt(g)}</figure><div class="pv-text"><p class="pv-genre">♫ NOW PLAYING</p><h3>${esc(g.title)}</h3><p class="pv-meta">${esc(playing.title)}</p><p class="pv-desc">${esc(g.description || '')}</p></div>`;
            // This preview is playback driven; clear the list preview cache so
            // pausing can immediately restore the currently highlighted row.
            this.pvGame = null;
            return;
        }
        super.renderPreview();
    }
    onHold() {
        const t = this.items[this.index]?.track;
        if (!t) return this.app.deny();
        const favs = read(FAVS, []); const on = !favs.includes(t.id);
        write(FAVS, on ? [...favs, t.id] : favs.filter((id) => id !== t.id));
        this.app.toast(on ? `★ Starred ${t.title}` : `Unstarred ${t.title}`);
        this.refresh();
    }
    refresh() {
        const keepId = this.items[this.index]?.track?.id;
        this.items = this.makeItems();
        if (keepId) {
            const i = this.items.findIndex((it) => it.track?.id === keepId);
            if (i >= 0) this.index = i;
        }
        this.renderRows();
    }
}

function uniqueGames(list) {
    const seen = new Set();
    const out = [];
    for (const s of list) {
        if (s?.game && !seen.has(s.game.id)) {
            seen.add(s.game.id);
            out.push(s.game);
            if (out.length >= 8) break;
        }
    }
    return out;
}

/** Does this game have tracks in the music library? */
export const gameHasMusic = (g) => tracks.some((t) => t.game === g.folder);

export function musicMenu(app, games) {
    const songs = buildSongs(games);
    const byId = new Map(songs.map((s) => [s.id, s]));
    const songIds = new Set(songs.map((s) => s.id));
    const favIds = new Set(read(FAVS, []));
    const favSongs = songs.filter((t) => favIds.has(t.id));
    const recentSongs = recentSongsList(byId, songIds);
    const mostSongs = mostPlayedSongsList(songs, songIds);
    const lists = read(LISTS, {});
    return [
        {
            label: 'All Songs', icon: '♫', meta: songs.length,
            hero: { pool: () => uniqueGames(songs), glyph: ICONS.sound, caption: `${songs.length} tracks from across the Garden` },
            action: () => app.push(new MusicView(app, games)),
        },
        {
            label: 'Starred Songs', icon: '★', meta: favSongs.length,
            hero: { pool: () => uniqueGames(favSongs), glyph: ICONS.fav, caption: favSongs.length ? `${favSongs.length} starred ${favSongs.length === 1 ? 'track' : 'tracks'}` : 'Hold ● on a song to star it' },
            action: () => app.push(new MusicView(app, games, 'favorites')),
        },
        {
            label: 'Recently Played', icon: ICONS.recent, meta: recentSongs.length || '',
            hero: { pool: () => uniqueGames(recentSongs), glyph: ICONS.recent, caption: recentSongs.length ? `Last: ${recentSongs[0].title}` : 'No songs played yet' },
            action: () => app.push(new MusicView(app, games, 'recent')),
        },
        {
            label: 'Most Played', icon: ICONS.play, meta: mostSongs.length || '',
            hero: { pool: () => uniqueGames(mostSongs), glyph: ICONS.play, caption: mostSongs.length ? `Top: ${mostSongs[0].title} (${pluralPlays(mostSongs[0].plays)})` : 'No songs played yet' },
            action: () => app.push(new MusicView(app, games, 'most')),
        },
        ...Object.entries(lists).map(([name, ids]) => {
            const idSet = new Set(Array.isArray(ids) ? ids : []);
            const plSongs = songs.filter((t) => idSet.has(t.id));
            return {
                label: name, icon: '▤', meta: plSongs.length || '',
                hero: { pool: () => uniqueGames(plSongs), glyph: ICONS.list, caption: plSongs.length ? `${plSongs.length} ${plSongs.length === 1 ? 'track' : 'tracks'}` : 'Empty playlist' },
                action: () => app.push(new MusicView(app, games, 'playlist', name)),
            };
        }),
        {
            label: 'New Playlist', icon: '+',
            hero: { glyph: ICONS.list, caption: 'Make a new playlist' },
            action: () => {
                const name = prompt('Playlist name'); if (!name?.trim()) return;
                const data = read(LISTS, {}); if (data[name.trim()]) return app.toast('That playlist already exists');
                data[name.trim()] = []; write(LISTS, data); app.toast(`Created ${name.trim()}`); app.top.refresh();
            },
        },
        {
            label: 'Add Playing Song to Playlist', icon: '＋',
            hero: { glyph: ICONS.sound, caption: 'Save the current track to a playlist' },
            action: () => {
                if (!player || player.paused) return app.toast('Play a song first');
                const t = tracks.find((x) => new URL(`../../${x.game}/audio/${x.file}`, import.meta.url).href === player.src);
                if (!t) return;
                const data = read(LISTS, {}); const names = Object.keys(data); if (!names.length) return app.toast('Create a playlist first');
                const name = prompt(`Add ${t.title} to which playlist?\n${names.join(', ')}`, names[0]); if (!name || !data[name]) return;
                if (!data[name].includes(`${t.game}/${t.file}`)) data[name].push(`${t.game}/${t.file}`);
                write(LISTS, data); app.toast(`Added to ${name}`);
            },
        },
    ];
}
