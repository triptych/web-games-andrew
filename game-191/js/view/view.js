// The view: reads G every frame, answers its events, never writes to it.

import { Stage } from './stage.js';
import { Level } from './level.js';
import { Mech } from './mech.js';
import { Aliens } from './aliens.js';
import { Props } from './props.js';
import { Fx } from './fx.js';
import { Overlay } from './over.js';
import { shockOn, shockPhase } from '../sim/game.js';
import { ENEMIES, GRUNTS } from '../sim/data/enemies.js';
import { isBossDeck } from '../config.js';

export class View {
    constructor(canvas, over, settings) {
        this.low = settings.quality === 'low'; this.stage = new Stage(canvas, { quality: settings.quality }); const s = this.stage.scene;
        this.mech = new Mech(s, this.low); this.aliens = new Aliens(s, this.low); this.fx = new Fx(s, this.stage, this.low); this.over = new Overlay(over); this.level = this.props = null; this.L = null; this.stop = 0; this.nums = true; this.stepSound = null;
        this.onStep = (x, y, w = 1) => { this.fx.puff(x, 0.1, y, 2, 0x7a746a, 1, { size: 0.35, a: 0.25, life: 0.5 }); if (!this.stage.calm) this.stage.shake = Math.min(1, Math.max(this.stage.shake, 0.09 * w)); this.stepSound?.(w); }; this.mech.onStep = this.onStep;
    }
    /** A new deck: throw the old one away, build the new one. */
    enter(G) {
        this.level?.dispose(); this.props?.dispose(); this.L = G.L; this.fx.clear(); this.over.clear(); this.level = new Level(this.stage.scene, G, this.low); this.props = new Props(this.stage.scene, G, this.low); this.mech.place(G.m); this.stage.snap(G.m.x, G.m.y); this.stage.kx = this.stage.ky = 0; this.stage.zoom = this.stage.calm ? 1 : 1.25; this.stage.zoomT = G.L.deck ? 1 : 1.18;
        if (G.L.deck > 0) this.aliens.warm([...new Set([...GRUNTS.filter((k) => ENEMIES[k].deck <= G.L.deck), ...G.foes.map((f) => f.k)])]);
        this.props.refresh(G);
    }
    onEvents(G, ev) {
        for (const e of ev) {
            this.fx.onEvent(e, G); this.over.onEvent(e, G, this.nums);
            if (e.type === 'shoot' && !['drone', 'sentry'].includes(e.k)) this.mech.recoil = e.k === 'rail' || e.k === 'scattergun' || e.k === 'saw' ? 1.6 : 0.7; else if (e.type === 'arc') this.mech.recoil = 0.4; else if (e.type === 'rocket') this.mech.podKick = 1; else if (e.type === 'hurt' && e.from !== null && e.from !== undefined) this.mech.hit(e.from); else if (e.type === 'rescued') this.props.rescued(e.x, e.y);
            if (e.type === 'kill' && !this.stage.calm) this.stop = Math.max(this.stop, e.boss ? 0.5 : e.r > 1 ? 0.05 : 0);
            if (e.type === 'boss') this.stage.zoomT = 1.16; else if (e.type === 'bossdead') this.stage.zoomT = 1;
        }
    }
    frame(G, dt, time, o) {
        if (this.mech.ride !== G.R.ride) { this.mech.dispose(); this.mech = new Mech(this.stage.scene, this.low, G.R.ride); this.mech.onStep = this.onStep; this.mech.place(G.m); }
        if (this.L !== G.L) this.enter(G);
        const S = this.stage, m = G.m; S.low = !G.R.over && m.hull < G.S.hull * 0.25 && G.phase === 'deck' ? 0.16 + 0.07 * Math.sin(time * 5) : 0; S.coldT = m.buff.watch > 0 ? 1 : 0;
        S.safe = o.safe || null; S.update(dt, time, m, o.look ?? 1.6, G.L.rooms[G.here]); this.level.update(dt, G, isBossDeck(G.L.deck) || shockOn(G) ? (shockOn(G) ? 1 : 0) : shockPhase(G) > 2.7 ? 0.5 : 0);
        this.mech.update(dt, time, G); this.aliens.update(dt, time, G); this.props.update(dt, time, G); this.fx.update(dt, time, G); S.render(); this.over.draw(dt, time, G, S, o);
    }
}
