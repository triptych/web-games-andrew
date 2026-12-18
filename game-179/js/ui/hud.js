// The surface HUD: health, armour, oxygen, storm, objective and its arrow, ammo, abilities, the
// dropship timer, Sable's health, radio chatter and pickups. Reads E; never changes it.

import { GUNS, EXTRACT, PLAYER } from '../config.js';
import { ABILITIES } from '../sim/data.js';
import { PEOPLE } from '../sim/story.js';
import { goal } from '../sim/fps.js';
import { routeField, routeAhead, cellAt } from '../sim/world.js';

const $ = (id) => document.getElementById(id);

export class Hud {
    constructor(audio) {
        this.audio = audio;
        this.radioT = 0;
        this.radioQ = [];
        this.vign = 0;
        this.flash = 0;
        this.hitT = 0;
        this.goalCell = -1; this.field = null; this.fieldT = 0;
        this.cache = {};
    }

    begin(E) {
        this.E = E;
        this.goalCell = -1;
        this.radioQ.length = 0; this.radioT = 0;
        $('radio').hidden = true;
        $('pickup-feed').innerHTML = '';
        const ab = $('abilities');
        ab.innerHTML = '';
        E.spec.abilities.forEach((id, i) => {
            const d = document.createElement('div');
            d.className = 'abil';
            d.id = 'abil' + i;
            d.textContent = `${i === 0 ? 'Q' : 'F'} ${ABILITIES[id].name}`;
            ab.appendChild(d);
        });
        for (const i of [0, 1]) {
            const b = $('t-ab' + (i + 1));
            const id = E.spec.abilities[i];
            b.hidden = !id;
            if (id) b.textContent = ABILITIES[id].name.toUpperCase();
        }
    }

    set(id, prop, val) {
        const key = id + prop;
        if (this.cache[key] === val) return;
        this.cache[key] = val;
        const el = $(id);
        if (prop === 'text') el.textContent = val;
        else if (prop === 'width') el.style.width = val;
        else if (prop === 'hidden') el.hidden = val;
        else if (prop === 'class') el.className = val;
        else if (prop === 'opacity') el.style.opacity = val;
        else if (prop === 'transform') el.style.transform = val;
    }

    onEvents(events) {
        for (const e of events) {
            if (e.type === 'radio') this.radioQ.push(e);
            else if (e.type === 'hurt') this.vign = Math.min(1, this.vign + e.dmg / 30);
            else if (e.type === 'bolt') this.flash = Math.max(this.flash, 0.6);
            else if (e.type === 'hit') this.hitT = 0.12;
            else if (e.type === 'pickup') {
                const d = document.createElement('div');
                d.textContent = e.label;
                $('pickup-feed').appendChild(d);
                setTimeout(() => d.remove(), 2300);
            } else if (e.type === 'objective') this.toastObj(e.label);
        }
    }
    toastObj(label) {
        const d = document.createElement('div');
        d.textContent = '✔ ' + label;
        d.style.color = '#7fe0a8';
        $('pickup-feed').appendChild(d);
        setTimeout(() => d.remove(), 2300);
    }

    frame(E, dt) {
        const p = E.player;
        // vitals
        this.set('hp', 'text', String(Math.ceil(p.hp)));
        this.set('hud-left', 'class', '');
        $('hp').parentElement.classList.toggle('low', p.hp < 30);
        this.set('armor', 'text', String(Math.ceil(p.armor)));
        $('armor').parentElement.hidden = p.armor <= 0;
        const o2 = p.o2 / p.o2Max;
        this.set('o2-bar', 'width', (o2 * 100).toFixed(1) + '%');
        $('o2-bar').parentElement.parentElement.classList.toggle('low', o2 < 0.25);
        this.set('storm-bar', 'width', (E.storm * 100).toFixed(1) + '%');
        // gun
        const g = GUNS.find((k) => k.id === p.guns[p.cur]);
        this.set('gun-name', 'text', g.name);
        this.set('gun-ammo', 'text', g.ammo ? String(p.ammo[g.ammo] || 0) : '∞');
        // abilities
        E.spec.abilities.forEach((id, i) => {
            const cd = p.cds[i];
            const el = $('abil' + i);
            if (el) { el.classList.toggle('cd', cd > 0); el.textContent = `${i === 0 ? 'Q' : 'F'} ${ABILITIES[id].name}${cd > 0 ? ' ' + Math.ceil(cd) : ''}`; }
            $('t-ab' + (i + 1)).classList.toggle('cd', cd > 0);
        });
        // objective
        const gl = goal(E);
        this.set('obj-text', 'text', gl.label);
        const d = Math.hypot(gl.x - p.x, gl.z - p.z);
        this.set('obj-dist', 'text', `${Math.round(d)} m`);
        // the arrow follows the walking route, not the straight line
        this.fieldT -= dt;
        if (gl.cell !== this.goalCell || this.fieldT <= 0) { this.goalCell = gl.cell; this.field = routeField(E, gl.cell); this.fieldT = 1.5; }
        const ah = cellAt(E.L, p.x, p.z) >= 0 ? routeAhead(E, this.field, p.x, p.z) : null;
        const tx = ah ? ah.x : gl.x, tz = ah ? ah.z : gl.z;
        const ang = Math.atan2(tx - p.x, -(tz - p.z)) - p.yaw;
        this.set('arrow', 'transform', `rotate(${(ang * 180 / Math.PI).toFixed(0)}deg)`);
        this.set('arrow', 'opacity', d < 4 || E.phase === 'done' ? '0' : '0.85');
        // extraction
        const ex = E.phase === 'extract';
        this.set('extract', 'hidden', !ex);
        if (ex) {
            this.set('extract-bar', 'width', (E.extract.t / EXTRACT.hold * 100).toFixed(1) + '%');
            const inZone = Math.hypot(p.x - E.extract.x, p.z - E.extract.z) < E.extract.r + 2;
            this.set('extract-text', 'text', inZone ? `${Math.max(0, Math.ceil(EXTRACT.hold - E.extract.t))}s` : 'GET IN THE ZONE');
        }
        // boss
        const boss = E.enemies.find((e) => e.type === 'sable' && !e.dead && e.alert);
        this.set('boss', 'hidden', !boss);
        if (boss) this.set('boss-bar', 'width', (boss.hp / boss.maxHp * 100).toFixed(1) + '%');
        // hint
        let hint = E.hint;
        if (E.phase === 'drop') hint = 'Dropping…';
        if (p.dead) hint = 'DOWN — Brandt is coming for you';
        if (E.phase === 'done' && E.outcome === 'extracted') hint = 'EXTRACTED';
        if (E.phase === 'done' && E.outcome === 'aborted') hint = 'EMERGENCY EXTRACTION';
        if (E.player.o2 <= 0 && !p.dead) hint = hint || 'NO OXYGEN — get to the dropship';
        this.set('hint', 'text', hint);
        // vignette and flash
        this.vign = Math.max(p.hp < 25 ? 0.35 + Math.sin(performance.now() / 200) * 0.1 : 0, this.vign - dt * 1.8);
        this.set('vignette', 'opacity', this.vign.toFixed(2));
        this.flash = Math.max(0, this.flash - dt * 2.5);
        this.set('flash', 'opacity', (this.flash * 0.5).toFixed(2));
        this.hitT = Math.max(0, this.hitT - dt);
        $('crosshair').classList.toggle('hit', this.hitT > 0);
        // radio
        this.radioT -= dt;
        if (this.radioT <= 0) {
            const m = this.radioQ.shift();
            if (m) {
                const who = PEOPLE[m.who] || PEOPLE.brandt;
                $('radio').hidden = false;
                $('radio-face').src = `assets/art/${who.portrait}.jpg`;
                $('radio-who').textContent = who.name.toUpperCase();
                $('radio-who').style.color = who.color;
                $('radio-text').textContent = m.text;
                const dur = m.vo ? this.audio.voice(m.vo) : 0;
                this.radioT = Math.max(3.2, dur + 0.8);
            } else $('radio').hidden = true;
        }
        void PLAYER;
    }
}
