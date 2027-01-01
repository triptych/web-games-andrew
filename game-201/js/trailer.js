// The opening film (trailer/trailer.mp4; how it was made: dev/trailer/README.md). Nothing is downloaded until it is asked for.
// Captions come from the video's own track but are drawn by the page, so an upright phone can show them big, under the picture.

const $ = (id) => document.getElementById(id);
const SRC = () => (Math.min(innerWidth, innerHeight) < 500 ? 'trailer/trailer-small.mp4' : 'trailer/trailer.mp4');       // 5 MB for a phone, not 9

export class Trailer {
    constructor({ onEnd, onFail }) {
        this.on = false; this.onFail = onFail;
        const v = this.v = $('film-video'); this.track = v.querySelector('track').track;
        // a browser without H.264 is never shown a film it cannot play
        this.can = !!v.canPlayType?.('video/mp4; codecs="avc1.64001f, mp4a.40.2"');
        this.track.addEventListener('cuechange', () => { $('film-cap').textContent = [...(this.track.activeCues || [])].map((c) => c.text).join(' '); });
        v.addEventListener('ended', () => { if (this.on) onEnd(); });
        v.addEventListener('error', () => { if (this.on) onFail(); });
        for (const e of ['play', 'pause']) v.addEventListener(e, () => { $('film-pause').textContent = v.paused ? 'Play' : 'Pause'; });
        const toggle = () => { if (v.paused) this.start(); else v.pause(); };
        v.addEventListener('click', toggle); $('film-pause').addEventListener('click', toggle);
        document.addEventListener('visibilitychange', () => { if (document.hidden && this.on) v.pause(); });
    }
    /** Call from a click: browsers only allow sound after one. */
    play(volume) {
        this.on = true; $('film-cap').textContent = ''; this.track.mode = 'hidden';     // loaded and timed, but drawn by us
        if (!this.v.src) this.v.src = SRC();
        this.v.muted = volume <= 0;
        try { this.v.volume = Math.min(1, volume); this.v.currentTime = 0; } catch { /* not loaded yet */ }
        this.start();
    }
    start() { this.v.play()?.catch((e) => { if (this.on && e.name !== 'AbortError' && e.name !== 'NotAllowedError') this.onFail(); }); }
    stop() { this.on = false; this.v.pause(); this.v.removeAttribute('src'); this.v.load(); $('film-cap').textContent = ''; }
}
