// The console's cross game music library. Audio stays alive while the listener
// browses other screens; favorites and playlists live in local storage.
import tracks from '../music-library.json' with { type: 'json' };
import { ListView, gameArt } from './views.js';
import { esc } from './util.js';

const FAVS = 'console.music.favorites';
const LISTS = 'console.music.playlists';
const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} };
let player;

export class MusicView extends ListView {
    constructor(app, games, mode = 'all', playlist = '') {
        const gameMap = new Map(games.map((g) => [g.folder, g]));
        const songs = tracks.map((t, i) => ({ ...t, id: `${t.game}/${t.file}`, game: gameMap.get(t.game), title: t.title || t.file, index: i })).filter((t) => t.game);
        super(app, { title: mode === 'favorites' ? 'Starred Music' : playlist || 'Game Music', preview: 'game', empty: 'No music here yet.' });
        Object.assign(this, { songs, mode, playlist });
        this.items = this.makeItems();
    }
    makeItems() {
        let list = this.songs;
        if (this.mode === 'favorites') list = list.filter((t) => read(FAVS, []).includes(t.id));
        if (this.mode === 'playlist') list = list.filter((t) => (read(LISTS, {})[this.playlist] || []).includes(t.id));
        return list.map((t) => ({
            game: t.game, track: t, label: t.title, labelHTML: `${esc(t.title)}${read(FAVS, []).includes(t.id) ? ' <span class="music-star">★</span>' : ''}`,
            subHTML: `<span>${esc(t.game.title)}</span>`, say: `${t.title}, ${t.game.title}`,
            action: () => this.play(t),
        }));
    }
    play(t) {
        if (!player) player = new Audio();
        const src = new URL(`../../${t.game.folder}/audio/${t.file}`, import.meta.url);
        if (player.src === src.href && !player.paused) player.pause();
        else {
            player.src = src.href;
            player.loop = true;
            player.play()
                .then(() => this.app.messenger?.musicBoost(t.game.id))
                .catch(() => this.app.toast('Tap play to start audio'));
        }
        this.app.toast(`${player.paused ? 'Paused' : 'Playing'} · ${t.game.title}: ${t.title}`);
        this.app.say(`${player.paused ? 'Paused' : 'Playing'} ${t.title} from ${t.game.title}`);
        this.renderPreview();
    }
    renderPreview() {
        const playing = player && !player.paused ? this.songs.find((t) => new URL(`../../${t.game.folder}/audio/${t.file}`, import.meta.url).href === player.src) : null;
        if (playing) this.index = Math.max(0, this.items.findIndex((it) => it.track?.id === playing.id));
        super.renderPreview();
        if (this.pvEl && playing) {
            // Preview follows the playing song even when it is outside the current filter.
            const g = playing.game;
            this.pvEl.innerHTML = `<figure class="pv-art">${gameArt(g)}</figure><div class="pv-text"><p class="pv-genre">♫ NOW PLAYING</p><h3>${esc(g.title)}</h3><p class="pv-meta">${esc(playing.title)}</p><p class="pv-desc">${esc(g.description || '')}</p></div>`;
        }
    }
    onHold() {
        const t = this.items[this.index]?.track;
        if (!t) return this.app.deny();
        const favs = read(FAVS, []); const on = !favs.includes(t.id);
        write(FAVS, on ? [...favs, t.id] : favs.filter((id) => id !== t.id));
        this.app.toast(on ? `★ Starred ${t.title}` : `Unstarred ${t.title}`);
        this.refresh();
    }
    refresh() { this.items = this.makeItems(); this.renderRows(); }
    onSelect() { const it = this.items[this.index]; if (it?.track) this.play(it.track); else super.onSelect(); }
}

export function musicMenu(app, games) {
    const lists = read(LISTS, {});
    return [
        { label: 'All Songs', icon: '♫', meta: tracks.length, action: () => app.push(new MusicView(app, games)) },
        { label: 'Starred Songs', icon: '★', meta: read(FAVS, []).length, action: () => app.push(new MusicView(app, games, 'favorites')) },
        ...Object.keys(lists).map((name) => ({ label: name, icon: '▤', action: () => app.push(new MusicView(app, games, 'playlist', name)) })),
        { label: 'New Playlist', icon: '+', action: () => {
            const name = prompt('Playlist name'); if (!name?.trim()) return;
            const data = read(LISTS, {}); if (data[name.trim()]) return app.toast('That playlist already exists');
            data[name.trim()] = []; write(LISTS, data); app.toast(`Created ${name.trim()}`); app.top.refresh();
        } },
        { label: 'Add Playing Song to Playlist', icon: '＋', action: () => {
            if (!player || player.paused) return app.toast('Play a song first');
            const t = tracks.find((x) => new URL(`../../${x.game}/audio/${x.file}`, import.meta.url).href === player.src);
            if (!t) return;
            const data = read(LISTS, {}); const names = Object.keys(data); if (!names.length) return app.toast('Create a playlist first');
            const name = prompt(`Add ${t.title} to which playlist?\n${names.join(', ')}`, names[0]); if (!name || !data[name]) return;
            if (!data[name].includes(`${t.game}/${t.file}`)) data[name].push(`${t.game}/${t.file}`);
            write(LISTS, data); app.toast(`Added to ${name}`);
        } },
    ];
}
