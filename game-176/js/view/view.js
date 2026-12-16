// Every canvas in one place: the room behind the desk, the dial, the scope, the cassette window and the map.
// Reads G, answers events, never changes G.

import { Room } from './room.js';
import { Dial, Scope, Reels } from './instruments.js';
import { MapView } from './map.js';

export class View {
    constructor() {
        const $ = (id) => document.getElementById(id);
        this.room = new Room($('view'));
        this.dial = new Dial($('dial'));
        this.scope = new Scope($('scope'));
        this.reels = new Reels($('reels'));
        this.map = new MapView($('mapc'));
    }
    onEvents(G, events) { this.room.onEvents(G, events); }
    frame(G, dt, time, playing) {
        this.room.frame(G, dt, time, playing);
        if (!playing) return;
        this.dial.frame(G, dt, time);
        this.scope.frame(G, dt, time);
        this.reels.frame(G, dt, time);
        this.map.frame(G, dt, time);
    }
}
