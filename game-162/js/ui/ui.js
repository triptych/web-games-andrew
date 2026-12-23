// SAGEBOUND — the UI. The dock under (or over) the picture shows whatever the moment needs: a line of dialogue,
// battle commands, a prompt, the roads from here; full menus open as sheets (ui/sheets.js). It reads G and gives
// commands through act(); it never writes G.

import { h, icon, portrait, spriteEl, itemIcon, nameOf, fmt, bar, opt } from './dom.js';
import { SCENES, SPEAKERS } from '../sim/data/story.js';
import { ABILITIES, EL_NAME, EL_COLOR, STATUS } from '../sim/data/skills.js';
import { ITEMS } from '../sim/data/items.js';
import { NODES, TOWNS, DUNGEONS, SAGES, FISH_SPOTS } from '../sim/data/regions.js';
import { mode, roads, dungeonAt, startFloors, canEndless, fishSpots, life as L } from '../sim/game.js';
import { heroBy, heroAbilities, abilityCost, heroStats, activeParty } from '../sim/party.js';
import { count, itemName, sagesFreed, gearName } from '../sim/core.js';
import { autoBattle } from '../sim/bot.js';
import { BOSS_FLOOR, floorLevel } from '../sim/dungeon.js';
import { Sheets } from './sheets.js';
import { quest } from '../sim/quest.js';
import { CLASSES } from '../sim/data/classes.js';
import { heroLook, W, H } from '../view/view.js';
import * as walk from './walk.js';

const FOCUSABLE = 'button:not([disabled]), select, input, [tabindex="0"]';
const REPEAT = 0.13;           // seconds between steps while a direction is held
/** The supplies the field window counts: [icon, name, how many] (potions and ethers of every grade together). */
const SUPPLIES = [['potion', 'Potions', ['potion', 'hi_potion', 'x_potion']], ['ether', 'Ethers', ['ether', 'hi_ether']], ['elixir', 'Elixirs', ['elixir']],
    ['phoenix', 'Phoenix Feathers', ['phoenix']], ['tent', 'Tents', ['tent']], ['torch', 'Torches', ['torch']], ['key', 'Lockpicks', ['lockpick']], ['wing', 'Warp Wings', ['warp_wing']]];
const supplies = (G) => SUPPLIES.map(([ic, label, ids]) => [ic, label, ids.reduce((n, id) => n + count(G, id), 0)]);

export class UI {
    constructor({ view, audio, input, act, getG, settings, onSettings, onQuit }) {
        Object.assign(this, { view, audio, input, act, getG, settings, onSettings, onQuit });
        this.panel = document.getElementById('panel');
        this.log = document.getElementById('log');
        this.sig = '';
        this.sc = null;            // the scene being read: { id, i }
        this.bc = null;            // battle commands being chosen
        this.fish = null;          // the fishing minigame
        this.moveT = 0; this.held = null;
        this.auto = null;          // 1.1.0: the walk a tap began: { goal, seen: the monsters in sight }
        this.sheets = new Sheets(this);
        this.autoBattle = false;
        this.stack = [];           // open screens (title, howto, settings) from index.html
        for (const id of ['howto', 'settings']) {
            const el = document.getElementById(id);
            el.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) { this.audio.blip('back'); this.closeScreen(id); } });
        }
        this.bindSettings();
        document.getElementById('btn-menu').addEventListener('click', () => this.openMenu());
        // the new-quest banner; tapping it opens the quest page
        this.qb = h('button#quest-banner', { hidden: true, type: 'button', onclick: () => { this.hideBanner(); this.openQuest(); } });
        document.body.append(this.qb);
        this.pendingQuest = null;
        // tapping the picture: battle targets, dialogue
        document.getElementById('view').addEventListener('pointerdown', (e) => this.onStageTap(e));
        // A click in the dock or a sheet counts only if the press began in it. The dock appears and moves when the hero
        // walks out of the gate, so the finger lifting off the d-pad would otherwise "click" the road under it.
        let downIn = null;
        window.addEventListener('pointerdown', (e) => { downIn = e.target; }, { capture: true });
        window.addEventListener('click', (e) => {
            if (!e.isTrusted || e.detail === 0) return;       // keyboard and scripted clicks
            for (const box of [this.panel, this.sheets.host]) {
                if (box.contains(e.target) && !(downIn instanceof Node && box.contains(downIn))) { e.stopPropagation(); e.preventDefault(); return; }
            }
        }, { capture: true });
    }
    get G() { return this.getG(); }

    // ------------------------------------------------------------------ screens from index.html
    openScreen(id) { const el = document.getElementById(id); el.hidden = false; if (!this.stack.includes(id)) this.stack.push(id); if (id === 'settings') this.fillSettings(); this.focusFirst(el); }
    closeScreen(id) { document.getElementById(id).hidden = true; this.stack = this.stack.filter((s) => s !== id); }
    topScreen() { return this.stack[this.stack.length - 1] || null; }
    bindSettings() {
        const s = this.settings;
        const upd = () => this.onSettings(s);
        document.getElementById('set-sfx').addEventListener('input', (e) => { s.sfx = +e.target.value; upd(); });
        document.getElementById('set-music').addEventListener('input', (e) => { s.music = +e.target.value; upd(); });
        document.getElementById('set-voice').addEventListener('input', (e) => { s.voice = +e.target.value; upd(); });
        document.getElementById('set-speed').addEventListener('change', (e) => { s.speed = +e.target.value; upd(); });
        document.getElementById('set-touch').addEventListener('change', (e) => { s.touch = e.target.value; upd(); });
        document.getElementById('set-zoom').addEventListener('change', (e) => { s.zoom = e.target.value; upd(); });
        document.getElementById('set-delete').addEventListener('click', () => { if (window.confirm('Delete your saved game? This cannot be undone.')) this.onSettings(s, 'delete'); });
    }
    fillSettings() {
        const s = this.settings;
        document.getElementById('set-sfx').value = s.sfx;
        document.getElementById('set-music').value = s.music;
        document.getElementById('set-voice').value = s.voice ?? 0.9;
        document.getElementById('set-speed').value = String(s.speed || 1);
        document.getElementById('set-touch').value = s.touch;
        document.getElementById('set-zoom').value = String(s.zoom || 'auto');
    }

    toast(text) {
        const box = document.getElementById('toasts');
        const el = h('div.toast', text);
        box.append(el);
        setTimeout(() => el.remove(), 2900);
        while (box.children.length > 4) box.firstChild.remove();
    }
    say(text) {
        this.log.append(h('div', text));
        while (this.log.children.length > 4) this.log.firstChild.remove();
        setTimeout(() => this.log.firstChild && this.log.firstChild.textContent === text && this.log.firstChild.remove(), 5200);
    }
    clearLog() { this.log.textContent = ''; }

    // ------------------------------------------------------------------ simulation events
    onEvents(events) {
        const G = this.G;
        currentG = G;
        for (const e of events) {
            switch (e.type) {
                case 'msg': if (!G.battle) this.say(e.text); break;
                case 'newquest': this.pendingQuest = e; break;
                case 'chest': if (e.items?.length) this.say(`Found ${e.items.map(nameItem).join(', ')}.`); break;
                case 'levelup': { const hero = heroBy(G, e.hid); if (hero && G.party.includes(hero.id)) this.toast(`${hero.name} reached level ${e.lv}!`); break; }
                case 'classup': { const hero = heroBy(G, e.hid); if (hero && G.party.includes(hero.id)) this.toast(`${hero.name}: ${e.cls ? cap(e.cls) : 'class'} level ${e.lv}`); break; }
                case 'quest': this.toast(`Job done: +${fmt(e.gold)} gold${e.item ? ` and ${nameItem(e.item)}` : ''}${e.rank ? ` · Guild rank up!` : ''}`); break;
                case 'checkpoint': this.toast(`Checkpoint: you can start from floor ${e.floor}.`); break;
                case 'sage': this.toast(`${SAGES[e.d].name} is free!`); break;
                case 'recruit': { const hero = heroBy(G, e.hid); if (hero) this.toast(`${hero.name} joins the party!`); break; }
                case 'catch': this.toast(`Caught a ${itemName(e.fish)}!`); break;
                case 'escape': this.toast('It got away…'); break;
                case 'harvest': this.say(`Harvested ${e.n} ${itemName(e.crop)}.`); break;
                case 'cook': this.toast(`${e.fresh ? 'New recipe! ' : ''}Cooked ${itemName(e.meal)}.`); break;
                case 'forge': if (!e.new) this.toast(e.ok ? `Forged to +${e.plus}!` : 'The forging failed. The metal cools unchanged.'); else this.toast('A masterwork is born!'); break;
                case 'craft': this.toast(`Made ${e.out === 'up_skylark' ? 'the Skylark' : itemName(e.out) || e.out}${e.n > 1 ? ` ×${e.n}` : ''}.`); break;
                case 'wipe': this.clearLog(); break;
                case 'floor': this.clearLog(); break;
                case 'lore': break;
                case 'rest': if (e.tent) this.toast('The party rests in the tent.'); break;
                case 'day': break;
                default: break;
            }
        }
        this.sig = '';     // something changed: rebuild the panel
    }

    // ------------------------------------------------------------------ the frame
    frame(dt) {
        const G = this.G;
        if (!G) return;
        if (this.sheets.open) { this.stopWalk(); this.sheets.frame(dt); this.keys(); return; }
        let m = mode(G);
        let busy = this.view.busy();
        // a held direction walks; a tap steps once
        const st = this.input.state();
        const dir = Math.abs(st.x) > 0.4 || Math.abs(st.y) > 0.4 ? (Math.abs(st.x) >= Math.abs(st.y) ? [Math.sign(st.x), 0] : [0, Math.sign(st.y)]) : this.padDir;
        if ((m === 'dungeon' || (m === 'town' && G.loc.town === 'hearthmere')) && !busy && dir) {
            const same = this.held && this.held[0] === dir[0] && this.held[1] === dir[1];
            this.moveT -= dt;
            if (!same || this.moveT <= 0) {
                this.moveT = same ? REPEAT : REPEAT * 1.8;
                this.held = dir;
                const r = this.act({ t: m === 'dungeon' ? 'dmove' : 'tmove', dx: dir[0], dy: dir[1] });
                if (r === 'battle' || r === 'door' || r === 'talk' || r === 'gate' || r === 'prompt' || r === 'stairs') { this.held = null; this.padDir = null; this.input.clear(); }
                // the step may have changed where we are (the gate puts us on the world map): never render the old mode
                m = mode(G); busy = this.view.busy();
            }
        } else if (!dir && !this.auto) { this.held = null; this.moveT = 0; }
        if (this.auto) { this.autoWalk(dt, G, m, busy, dir); m = mode(G); busy = this.view.busy(); }
        if (m === 'shop' && !this.sheets.open) this.sheets.openShop();
        if (m === 'create' && !this.sheets.open) this.sheets.openCreate();
        if (m === 'fishing') this.fishFrame(dt);
        if (m === 'battle' && !busy && G.battle.phase === 'cmd' && this.autoBattle) { this.submitRound(autoBattle(G)); }
        // a new quest is announced once the story scenes are over and the party is free to move
        if (this.pendingQuest && (m === 'town' || m === 'world' || m === 'dungeon') && !busy) { this.pendingQuest = null; this.announceQuest(); }
        if (m === 'talk' && this.lastM !== 'talk') this.talkAt = performance.now();
        if (this.onFoot(G, m) && !this.onFoot(G, this.lastM)) this.footAt = performance.now();
        this.lastM = m;
        const sig = this.signature(G, m, busy);
        if (sig !== this.sig) { this.sig = sig; this.render(G, m, busy); this.bsig = null; }
        // the party's bars follow each hit as it plays; only they are redrawn, so a button never changes under a finger
        if (m === 'battle') {
            const bs = this.battleSig(G), old = this.panel.querySelector('.bparty');
            if (bs !== this.bsig && old) { this.bsig = bs; old.replaceWith(this.partyStatus(G)); }
        }
        this.keys();
    }
    /** Is the hero walking about (Hearthmere or a dungeon)? */
    onFoot(G, m) { return m === 'dungeon' || (m === 'town' && G.loc.town === 'hearthmere'); }
    // ------------------------------------------------------------------ tap to walk (1.1.0)
    /** One step of the walk a tap began. Any press, a hurt, a new monster in sight or anything but a plain step ends it. */
    autoWalk(dt, G, m, busy, dir) {
        if (dir || busy || !this.onFoot(G, m)) { this.stopWalk(); return; }
        this.moveT -= dt;
        const at = walk.spot(G, this.auto.goal);
        this.view.goal = at;
        if (this.moveT > 0) return;
        const s = walk.next(G, this.auto.goal);
        if (!s) { this.stopWalk(); return; }
        this.moveT = REPEAT;
        const where = G.dun;
        const hp = G.party.reduce((n, id) => n + (heroBy(G, id)?.hp || 0), 0);
        const r = this.act({ t: m === 'dungeon' ? 'dmove' : 'tmove', dx: s.dx, dy: s.dy });
        const hurt = G.party.reduce((n, id) => n + (heroBy(G, id)?.hp || 0), 0) < hp;
        const near = walk.watch(G), fresh = this.auto.goal.mon === undefined && near.some((id) => !this.auto.seen.includes(id));
        if (r !== 'move' || hurt || fresh || s.last || G.dun !== where) { this.stopWalk(); return; }
        this.auto.seen = near;
    }
    stopWalk() { if (this.auto || this.view.goal) { this.auto = null; this.view.goal = null; } }
    /** Walk to what was tapped: hit is a tile of the map with the map pixel under the finger (view.tileAt). */
    walkTo(hit) {
        const G = this.G;
        if (!hit || this.view.busy() || !this.onFoot(G, mode(G))) return false;
        const goal = walk.target(G, hit);
        this.stopWalk();
        if (!goal) return false;
        this.auto = { goal, seen: walk.watch(G) };
        this.moveT = 0;
        return true;
    }
    /** A in the field: talk to, open or use what the hero faces or stands beside. */
    useBeside() {
        const G = this.G, m = mode(G);
        // not in the first moments back on foot: the last press that ended a fight must not open the door beside you
        if (this.view.busy() || !this.onFoot(G, m) || !this.onFoot(G, this.lastM) || performance.now() - (this.footAt || 0) < 450) return;
        this.stopWalk();
        const d = walk.beside(G);
        if (d) this.act({ t: m === 'dungeon' ? 'dmove' : 'tmove', dx: d.dx, dy: d.dy });
    }

    /** The party's HP, MP and status as the fight shows them, so the bars move with each hit. */
    battleSig(G) { return G.battle.units.filter((u) => u.side === 'p').map((u) => { const s = this.view.unit(u.key) || u; return `${Math.round(s.hp)},${Math.round(s.mp ?? 0)},${s.alive},${Object.keys(s.st || {}).join('')}`; }).join(';'); }
    signature(G, m, busy) {
        // while auto-battle runs the window holds the same Stop button all fight: never rebuild it under a finger
        if (m === 'battle' && this.autoBattle && G.battle.phase !== 'over') return 'battle|auto';
        const field = this.fieldShown(G, m);
        const parts = [m, busy ? 1 : 0, field ? this.partySig(G) : '', G.loc.at, G.loc.node, G.loc.town, G.sceneQ[0], this.sc?.i, G.prompt?.kind, G.talk?.text, G.battle?.phase, G.battle?.round, G.dun?.floor, G.dun?.torch, JSON.stringify(this.bc?.k), this.bc?.sub, this.autoBattle, G.gold, G.day];
        return parts.join('|');
    }

    // ------------------------------------------------------------------ keyboard
    keys() {
        const press = this.input.next();
        if (!press) return;
        const k = press.key;
        const scr = this.topScreen();
        if (scr) {
            if (k === 'ArrowDown' || k === 'ArrowRight') this.moveFocus(1, document.getElementById(scr));
            else if (k === 'ArrowUp' || k === 'ArrowLeft') this.moveFocus(-1, document.getElementById(scr));
            else if ((k === 'Escape' || k === 'KeyX') && scr !== 'title') { this.audio.blip('back'); this.closeScreen(scr); }
            else if (k === 'Enter' && press.pad) document.activeElement?.click?.();
            return;
        }
        if (this.sheets.open) {
            const root = this.sheets.root;
            if (k === 'ArrowDown' || k === 'ArrowRight') this.moveFocus(1, root);
            else if (k === 'ArrowUp' || k === 'ArrowLeft') this.moveFocus(-1, root);
            else if (k === 'Escape' || k === 'KeyX' || k === 'Backspace') { this.audio.blip('back'); this.sheets.back(); }
            else if ((k === 'Enter' && press.pad) || ((k === 'KeyZ') && document.activeElement?.click)) document.activeElement?.click?.();
            return;
        }
        const G = this.G;
        const m = mode(G);
        const isA = k === 'Enter' || k === 'Space' || k === 'KeyZ' || k === 'KeyJ';
        const isB = k === 'Escape' || k === 'KeyX' || k === 'KeyK';
        if (m === 'battle' && this.autoBattle && isB) { this.stopAuto(); return; }
        if (m === 'dungeon' && k === 'KeyM') { this.toggleMap(); return; }
        if (m === 'dungeon' && isB && this.view.bigMap) { this.toggleMap(false); return; }
        if (this.view.busy()) { if (isA) this.view.hurry = true; return; }
        if (m === 'scene') { if (isA) this.nextLine(); return; }
        if (m === 'talk') { if (isA || isB) this.closeTalk(); return; }
        if (m === 'fishing') { if (isA) this.strike(); return; }
        if (m === 'battle' && G.battle.phase === 'over') { if (isA) this.endBattle(); return; }
        if ((m === 'dungeon' || m === 'town' || m === 'world') && isB) { this.openMenu(); return; }
        // everything else is a list: arrows move, A presses the focused choice, B backs out
        if (k === 'ArrowDown' || k === 'ArrowRight') { if (m === 'dungeon' || (m === 'town' && G.loc.town === 'hearthmere')) return; this.moveFocus(1, this.panel); }
        else if (k === 'ArrowUp' || k === 'ArrowLeft') { if (m === 'dungeon' || (m === 'town' && G.loc.town === 'hearthmere')) return; this.moveFocus(-1, this.panel); }
        else if (isA) {
            const f = document.activeElement;
            if (this.onFoot(G, m) && !this.panel.contains(f)) { this.useBeside(); return; }
            if (f && this.panel.contains(f) && f.click && !(k === 'Space' || k === 'Enter') ) f.click();
            else if (f && this.panel.contains(f) && press.pad) f.click();
            else if (!this.panel.contains(f)) { const first = this.panel.querySelector(FOCUSABLE); if (first && m !== 'dungeon' && m !== 'town') { first.focus(); } }
        } else if (isB) {
            if (m === 'battle' && this.bc) this.battleBack();
        }
    }
    moveFocus(d, root) {
        const list = [...root.querySelectorAll(FOCUSABLE)].filter((e) => e.offsetParent !== null);
        if (!list.length) return;
        const i = list.indexOf(document.activeElement);
        const n = list[(i + d + list.length) % list.length] || list[0];
        n.focus();
        n.scrollIntoView?.({ block: 'nearest' });
        this.audio.blip('move');
    }
    focusFirst(root) {
        const el = root.querySelector('.btn.primary:not([hidden]), ' + FOCUSABLE);
        if (el && this.input.lastDevice !== 'touch') el.focus({ preventScroll: true });
    }
    /** A press of the touch A button. */
    pressA() {
        if (this.sheets.open) { document.activeElement?.click?.(); return; }
        const G = this.G;
        const m = mode(G);
        if (this.view.busy()) { this.view.hurry = true; return; }
        if (m === 'scene') this.nextLine();
        else if (m === 'talk') this.closeTalk();
        else if (m === 'fishing') this.strike();
        else if (m === 'battle' && G.battle.phase === 'over') this.endBattle();
        else if (this.onFoot(G, m)) this.useBeside();
        else { const f = document.activeElement; if (f && this.panel.contains(f)) f.click(); }
    }
    /** The dungeon's automap: small in the corner, or large over the picture. */
    toggleMap(on = !this.view.bigMap) { this.view.bigMap = on; this.audio.blip(on ? 'ok' : 'back'); }
    stopAuto() { this.autoBattle = false; this.bc = null; this.sig = ''; this.audio.blip('back'); }
    pressB() {
        if (this.sheets.open) { this.sheets.back(); return; }
        const m = mode(this.G);
        if (m === 'battle' && this.autoBattle) { this.stopAuto(); return; }
        if (m === 'dungeon' && this.view.bigMap) { this.toggleMap(false); return; }
        if (m === 'battle' && this.bc) this.battleBack();
        else if (m === 'talk') this.closeTalk();
        else if (['dungeon', 'town', 'world'].includes(m)) this.openMenu();
    }
    announceQuest() {
        const q = quest(this.G);
        if (!q) return;
        const next = q.steps.find((x) => !x.done);
        this.qb.replaceChildren(h('span.qb-kicker', '✦ New quest ✦'), h('span.qb-title', q.title), next ? h('span.qb-next', next.text) : '');
        this.qb.setAttribute('aria-label', `New quest: ${q.title}. Open the quest page.`);
        this.qb.hidden = false;
        this.qb.classList.remove('show'); void this.qb.offsetWidth; this.qb.classList.add('show');
        clearTimeout(this.qbT);
        document.body.classList.add('qb-on');   // toasts move below it
        this.qbT = setTimeout(() => this.hideBanner(), 6000);
        this.audio.clip?.('gift', { vol: 0.6, rate: 0.9 });
    }
    hideBanner() { this.qb.hidden = true; document.body.classList.remove('qb-on'); }
    /** The menu, open at the current quest. */
    openQuest() {
        this.sheets.tab.menu = 'quest';
        this.openMenu();
    }
    openMenu() {
        const m = mode(this.G);
        if (!['dungeon', 'town', 'world'].includes(m) || this.view.busy()) return;
        this.audio.blip('ok');
        this.sheets.openMenu();
    }

    // ------------------------------------------------------------------ the panel
    show(content, { slim = false, focus = true } = {}) {
        this.panel.textContent = '';
        if (!content) { this.panel.hidden = true; return; }
        this.panel.hidden = false;
        this.panel.className = `win${slim ? ' slim' : ''}`;
        this.panel.append(content);
        if (focus && this.input.lastDevice !== 'touch') { const f = this.panel.querySelector('.opt:not([disabled]), .btn:not([disabled])'); if (f) f.focus({ preventScroll: true }); }
    }
    render(G, m, busy) {
        document.getElementById('hud-gold').textContent = `${fmt(G.gold)} G · Day ${G.day}`;
        document.getElementById('hud-where').textContent = where(G);
        switch (m) {
            case 'scene': return this.show(this.sceneBox(G));
            case 'battle': return this.show(this.battleBox(G, busy));
            case 'prompt': return this.show(this.promptBox(G));
            case 'talk': return this.show(this.talkBox(G));
            case 'fishing': return this.show(this.fishBox(G));
            case 'world': return this.show(busy ? null : this.worldBox(G));
            case 'town': return G.loc.town === 'hearthmere' ? this.showField(G, m) : this.show(this.outpostBox(G));
            case 'dungeon': return this.showField(G, m);
            default: return this.show(null);
        }
    }

    // ------------------------------------------------------------------ the field window (portrait)
    /** Walking about in Hearthmere or a dungeon on a tall screen: the space under the picture shows the party. */
    fieldShown(G, m) {
        return document.body.classList.contains('portrait') && (m === 'dungeon' || (m === 'town' && G.loc.town === 'hearthmere'));
    }
    partySig(G) {
        return G.party.map((id) => { const x = heroBy(G, id); return x ? `${x.id}:${x.lv}:${x.hp}:${x.mp}:${x.main}:${x.sub || ''}` : ''; }).join(',') + `|${G.meal?.id || ''}:${G.meal?.left || 0}|${supplies(G).map((x) => x[2]).join(',')}`;
    }
    showField(G, m) {
        // not focused: arrows walk here, and A must not press a button the player never chose
        return this.show(this.fieldShown(G, m) ? this.fieldBox(G) : null, { focus: false });
    }
    fieldBox(G) {
        const out = h('div.field');
        const q = quest(G);
        if (q) {
            const next = q.steps.find((x) => !x.done);
            out.append(opt({ icon: icon('rune', 22), cls: 'fquest', label: h('span', h('span.fq-k', 'Quest '), q.title), sub: next ? next.text : null, onclick: () => this.fieldGo(() => this.openQuest()) }));
        }
        const party = h('div.fparty');
        for (const id of G.party) {
            const x = heroBy(G, id);
            if (!x) continue;
            const s = heroStats(G, x);
            const cls = `${CLASSES[x.main]?.name || ''}${x.sub ? ` / ${CLASSES[x.sub]?.name || ''}` : ''}`;
            party.append(h(`button.fhero${x.hp <= 0 ? '.ko' : ''}`, {
                type: 'button', 'aria-label': `${x.name}, level ${x.lv} ${cls}, HP ${x.hp} of ${s.hp}, MP ${x.mp} of ${s.mp}`,
                onclick: () => this.fieldGo(() => this.openHero(x.id)),
            },
            h('span.fh-spr', spriteEl(heroLook(x), 36)),
            h('span.fh-main', h('span.fh-name', x.name), h('span.fh-cls', `Lv ${x.lv} ${cls}`)),
            h('span.fh-bars',
                h('span.fh-bar', h('b', 'HP'), bar(x.hp, s.hp), h('span.num', `${x.hp}/${s.hp}`)),
                h('span.fh-bar', h('b', 'MP'), bar(x.mp, s.mp, 'mp'), h('span.num', `${x.mp}/${s.mp}`)))));
        }
        out.append(party);
        // what is in the pack for the next fight: tap for the Items page
        out.append(h('button.fsup', { type: 'button', 'aria-label': `Supplies: ${supplies(G).map(([, label, n]) => `${n} ${label}`).join(', ')}. Open Items.`, onclick: () => this.fieldGo(() => this.openTab('items')) },
            supplies(G).map(([ic, label, n]) => h(`span.fs${n ? '' : '.none'}`, { title: label }, icon(ic, 20), h('span', `×${n}`)))));
        if (G.meal) out.append(h('div.small.good.fmeal', `Meal: ${nameOf(G.meal.id)} · ${G.meal.left} battle${G.meal.left === 1 ? '' : 's'} left`));
        out.append(h('div.fmenu', [['party', 'Party', 'sword'], ['items', 'Items', 'potion'], ['jobs', 'Jobs', 'gold'], ['chron', 'Chronicle', 'mat'], ['sys', 'System', 'key']]
            .map(([t, label, ic]) => opt({ icon: icon(ic, 18), label, onclick: () => this.fieldGo(() => this.openTab(t)) }))));
        return out;
    }
    /** A field-window button: a mouse click leaves the focus on it, and a later Z would press it again. */
    fieldGo(fn) { document.activeElement?.blur?.(); fn(); }
    /** The menu, open at one of its tabs. */
    openTab(t) {
        this.sheets.tab.menu = t;
        this.openMenu();
    }
    /** The menu, open at a hero's page (Back returns to the party list). */
    openHero(hid) {
        this.openTab('party');
        if (this.sheets.open) this.sheets.push(() => this.sheets.heroPage(hid));
    }

    // ------------------------------------------------------------------ dialogue
    sceneBox(G) {
        const id = G.sceneQ[0];
        const lines = SCENES[id] || [];
        if (!this.sc || this.sc.id !== id || this.sc.n !== G.sceneQ.length) {
            this.sc = { id, i: 0, n: G.sceneQ.length };
            this.audio.prefetch(lines.map((l) => l.vo));
            this.voice(lines[0]);
        }
        const L0 = lines[this.sc.i] || { who: 'narrator', text: '' };
        const S = SPEAKERS[L0.who] || SPEAKERS.narrator;
        const name = L0.who === 'hero' ? (G.heroes[0]?.name || '') : S.name;
        return h('div.talk', { onclick: () => this.nextLine(), role: 'button', tabindex: '0', 'aria-label': 'Next' },
            S.portrait ? portrait(S.portrait, 72) : null,
            h('div', { style: { flex: '1' } }, name ? h('div.who', name) : null, h('div.line', L0.text)),
            h('div.more', this.sc.i < lines.length - 1 ? '▼' : '■'));
    }
    voice(line) { if (line?.vo) this.audio.say(line.vo); else this.audio.hush(); }
    nextLine() {
        const G = this.G;
        const lines = SCENES[G.sceneQ[0]] || [];
        if (this.sc && this.sc.i < lines.length - 1) { this.sc.i++; this.voice(lines[this.sc.i]); this.sig = ''; return; }
        this.audio.hush();
        this.sc = null;
        this.act({ t: 'scene' });
    }

    // ------------------------------------------------------------------ talk and prompts
    /** Close a villager's words, but not in the first moments: the key or finger that walked into them is still down. */
    closeTalk() {
        if (performance.now() - (this.talkAt || 0) < 300) return;
        this.audio.blip('back');
        this.act({ t: 'close' });
    }
    talkBox(G) {
        const T = G.talk;
        return h('div.talk', { onclick: () => this.closeTalk(), role: 'button', tabindex: '0' },
            T.portrait ? portrait(T.portrait, 72) : null,
            h('div', { style: { flex: '1' } }, h('div.who', T.name), h('div.line', T.text)), h('div.more', '■'));
    }
    promptBox(G) {
        const P = G.prompt;
        let opts, text = P.text;
        if (P.kind === 'riddle') {
            if (!this.riddle || this.riddle.text !== P.text) {
                const order = P.opts.map((_, i) => i);
                for (let i = order.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [order[i], order[j]] = [order[j], order[i]]; }
                this.riddle = { text: P.text, order };
            }
            text = `The door speaks: "${P.text}"`;
            opts = this.riddle.order.map((i) => [P.opts[i], i]);
        } else if (P.opts) opts = P.opts.map((o, i) => [o, i]);
        else opts = [['Yes', 0], ['No', 1]];
        return h('div', h('p', { style: { margin: '2px 0 8px', fontSize: '17px' } }, text),
            h('div.list', opts.map(([o, i]) => opt({ label: o, onclick: () => { this.audio.blip('ok'); this.act({ t: 'answer', i }); } }))));
    }

    // ------------------------------------------------------------------ the world map
    worldBox(G) {
        const node = G.loc.node;
        const N = NODES[node];
        const out = h('div');
        out.append(h('h2', N.name));
        if (N.desc) out.append(h('div.dim.small', N.desc));
        const list = h('div.list', { style: { marginTop: '6px' } });
        const d = dungeonAt(G);
        if (d) {
            const DG = DUNGEONS[d];
            const best = G.records.endless[d] || 0;
            list.append(h('div.dim.small', `${DG.name} · monsters from level ${DG.base}${G.sages[d] ? ' · cleared' : ''}`));
            for (const f of startFloors(G, d)) {
                list.append(opt({ icon: icon('key', 20), label: f === 1 ? `Enter ${DG.name}` : `Start from the crystal on floor ${f}`, right: `Lv ${floorLevel(d, f, false)}`, onclick: () => this.act({ t: 'enter', d, floor: f }) }));
            }
            if (canEndless(G, d)) list.append(opt({ icon: icon('rune', 20), label: 'The Echo Depths', sub: 'Floors without end, deeper and richer', right: best ? `best B${best}` : 'new', onclick: () => this.act({ t: 'enter', d, floor: 1, endless: true }) }));
        }
        if (N.kind === 'town') list.append(opt({ icon: icon('gold', 20), label: `Enter ${N.name}`, onclick: () => this.act({ t: 'visit' }) }));
        for (const r of roads(G)) {
            const to = NODES[r.to];
            list.append(opt({
                label: `→ ${to.name}`, right: r.open ? (r.days ? `${r.days} day${r.days > 1 ? 's' : ''}` : 'near') : 'closed',
                sub: r.open ? (to.kind === 'dungeon' ? `dungeon · Lv ${to.lv}` : to.kind === 'town' ? 'town' : null) : gateHint(r.gate),
                disabled: !r.open, onclick: () => { this.audio.blip('ok'); const res = this.act({ t: 'travel', to: r.to }); if (res === 'closed') this.toast('That road is closed.'); },
            }));
        }
        list.append(this.questOpt(G));
        list.append(opt({ icon: icon('book', 20), label: 'Menu', onclick: () => this.openMenu() }));
        out.append(list);
        return out;
    }
    questOpt(G) {
        const q = quest(G);
        return opt({ icon: icon('rune', 20), label: 'Current quest', sub: q ? q.title : null, onclick: () => { this.audio.blip('ok'); this.openQuest(); } });
    }
    outpostBox(G) {
        const t = G.loc.town;
        const T = TOWNS[t];
        if (!T) return null;
        const cost = L.innCost(G, t);
        const out = h('div', h('h2', T.name), T.desc ? h('div.dim.small', T.desc) : null);
        const shopName = { harbor: 'Harbour Stores', smithy: 'Miners\' Smithy', arcanum: 'The Scholars\' Arcanum', bazaar: 'The Bazaar' }[T.shop] || 'Shop';
        out.append(h('div.list', { style: { marginTop: '6px' } },
            opt({ icon: icon('tent', 20), label: 'Rest at the inn', right: `${fmt(cost)} G`, onclick: () => { const r = this.act({ t: 'rest' }); this.toast(r === 'ok' ? 'You rest. Everyone is restored.' : 'Not enough gold.'); } }),
            opt({ icon: icon({ smithy: 'sword', arcanum: 'rune', bazaar: 'gold' }[T.shop] || 'potion', 20), label: shopName, onclick: () => this.act({ t: 'shop', shop: T.shop }) }),
            opt({ icon: icon('trade', 20), label: 'Market', sub: 'Trade goods between towns', onclick: () => this.act({ t: 'shop', shop: 'trading' }) }),
            opt({ icon: icon('fish', 20), label: `Fish: ${FISH_SPOTS[T.fish].name}`, onclick: () => this.act({ t: 'shop', shop: 'docks' }) }),
            this.questOpt(G),
            opt({ icon: icon('book', 20), label: 'Menu', onclick: () => this.openMenu() }),
            opt({ label: 'Leave town', onclick: () => this.act({ t: 'leave' }) })));
        return out;
    }

    // ------------------------------------------------------------------ fishing
    fishBox(G) {
        const F = G.fishing;
        // a zone sized by how hard the fish is to land; three strikes, each inside the zone counts a third
        if (!this.fish || this.fish.fish !== F.fish || this.fish.spot !== F.spot || this.fish.done) {
            const width = Math.max(0.1, 0.42 - F.diff * 0.035);
            this.fish = { fish: F.fish, spot: F.spot, x: 0, v: 0.55 + F.diff * 0.08, dir: 1, zone: [0.5 - width / 2 + (Math.random() - 0.5) * 0.4, width], hits: [], done: false, t: 0 };
            this.fish.zone[0] = Math.max(0.02, Math.min(0.98 - width, this.fish.zone[0]));
        }
        const f = this.fish;
        const zone = h('div.zone', { style: { left: `${f.zone[0] * 100}%`, width: `${f.zone[1] * 100}%` } });
        const mark = h('div.mark');
        f.el = mark;
        return h('div', h('h2', 'A bite!'), h('div.small.dim', 'Press A (or tap the bar) when the marker is in the green: three strikes.'),
            h('div.fishbar', { onpointerdown: (e) => { e.preventDefault(); this.strike(); } }, zone, mark),
            f.hitsEl = h('div.hits', ['○', '○', '○']));
    }
    fishFrame(dt) {
        const f = this.fish;
        if (!f || f.done || !f.el) return;
        f.t += dt;
        f.x += f.dir * f.v * dt * (1 + Math.sin(f.t * 3.1) * 0.35);
        if (f.x > 1) { f.x = 1; f.dir = -1; } else if (f.x < 0) { f.x = 0; f.dir = 1; }
        f.el.style.left = `${f.x * 100}%`;
    }
    strike() {
        const f = this.fish;
        if (!f || f.done) return;
        const hit = f.x >= f.zone[0] && f.x <= f.zone[0] + f.zone[1];
        f.hits.push(hit);
        this.audio.blip(hit ? 'ok' : 'nope');
        if (f.hitsEl) f.hitsEl.textContent = [0, 1, 2].map((i) => (i < f.hits.length ? (f.hits[i] ? '●' : '✕') : '○')).join(' ');
        f.v *= 1.15;
        if (f.hits.length >= 3) {
            f.done = true;
            const q = f.hits.filter(Boolean).length / 3;
            setTimeout(() => { this.act({ t: 'reel', q }); }, 250);
        }
    }

    // ------------------------------------------------------------------ battle
    battleBox(G, busy) {
        const B = G.battle;
        const wrap = h('div.bbox');     // landscape: the party on the left, the commands on the right
        wrap.append(this.partyStatus(G));
        if (B.phase === 'over') {
            if (busy) return wrap;
            return this.resultsBox(G);
        }
        // 1.0.6: the way out of auto-battle stays on screen while the fight plays (it used to wait for a pause that never came)
        if (this.autoBattle) {
            wrap.append(h('div.bauto', h('div.small.dim', 'Auto-battle is fighting for you.'), opt({ cls: 'stop', label: 'Stop auto-battle', sub: 'take over from the next round (or press B)', onclick: () => this.stopAuto() })));
            return wrap;
        }
        if (busy) { this.bc = null; return wrap; }
        if (!this.bc || this.bc.round !== B.round || this.bc.battle !== B) this.startCommands(G);
        // (an ambushed party has no one to command: the round was sent at once)
        if (!this.bc || G.battle !== B || this.view.busy()) return wrap;
        wrap.append(this.commandBox(G));
        return wrap;
    }
    partyStatus(G) {
        const B = G.battle;
        const now = this.bc?.order?.[this.bc.k];
        return h('div.bparty', B.units.filter((u) => u.side === 'p').map((u) => {
            const s = this.view.unit(u.key) || u;
            const sts = Object.keys(s.st || u.st || {}).map((k) => STATUS[k]?.icon || '').join('');
            return h(`div.bhero${u.key === now ? '.now' : ''}${s.alive === false ? '.ko' : ''}`,
                h('span.nm', u.name, sts ? h('span.small', ' ' + sts) : null),
                h('div', bar(s.hp, u.mhp), h('span.num', `${Math.max(0, Math.round(s.hp))}/${u.mhp}`)),
                h('div', bar(s.mp ?? u.mp, u.mmp, 'mp'), h('span.num', `${Math.round(s.mp ?? u.mp)}/${u.mmp}`)));
        }));
    }
    startCommands(G) {
        const B = G.battle;
        const order = B.units.filter((u) => u.side === 'p' && u.alive && !(B.round === 1 && B.first === 'e')).map((u) => u.key);
        this.bc = { battle: B, round: B.round, order, k: 0, cmds: {}, sub: null, pick: null, used: {} };
        if (!order.length) this.submitRound([]);
    }
    commandBox(G) {
        const B = G.battle;
        const bc = this.bc;
        const key = bc.order[bc.k];
        const u = B.units.find((q) => q.key === key);
        this.view.pick = key;
        this.view.target = null;
        if (!u) return h('div');
        const hero = heroBy(G, u.hid);
        const box = h('div', { style: { marginTop: '6px' } });
        const head = h('div.small.dim', `${u.name}'s turn`);
        box.append(head);
        if (bc.sub === 'skill') {
            const s = heroStats(G, hero);
            const abs = heroAbilities(G, hero).filter((a) => ABILITIES[a] && a !== 'attack');
            box.append(h('div.list', abs.map((a) => {
                const A = ABILITIES[a];
                const c = abilityCost(G, hero, a, s);
                const glyphs = (hero.glyphs[a] || []).length;
                return opt({ label: h('span', { style: { color: A.el ? EL_COLOR[A.el] : null } }, A.name, glyphs ? ` ✦${glyphs}` : ''), sub: A.desc, right: c ? `${c} MP` : '', disabled: c > u.mp, onclick: () => this.chooseTarget({ kind: 'ability', ab: a }, A.tgt) });
            }), opt({ label: '← Back', onclick: () => { bc.sub = null; this.sig = ''; } })));
            return box;
        }
        if (bc.sub === 'item') {
            const items = Object.keys(G.inv).filter((id) => ITEMS[id]?.cat === 'use' && !ITEMS[id].field && count(G, id) - (bc.used[id] || 0) > 0);
            box.append(h('div.list', items.length ? items.map((id) => opt({ icon: itemIcon(id, 20), label: ITEMS[id].name, sub: ITEMS[id].desc, right: `×${count(G, id) - (bc.used[id] || 0)}`, onclick: () => this.chooseTarget({ kind: 'item', item: id }, ITEMS[id].tgt || 'ally') }))
                : h('div.dim', 'Nothing to use.'), opt({ label: '← Back', onclick: () => { bc.sub = null; this.sig = ''; } })));
            return box;
        }
        if (bc.sub === 'target') {
            const { tgt } = bc.pick;
            const list = tgt === 'foe' ? B.units.filter((q) => q.side === 'e' && (this.view.unit(q.key)?.alive ?? q.alive))
                : tgt === 'ko' ? B.units.filter((q) => q.side === 'p' && !q.alive)
                    : B.units.filter((q) => q.side === 'p' && q.alive);
            box.append(h('div.list', list.map((t) => opt({
                label: t.name, right: t.side === 'p' ? `${Math.round(t.hp)}/${t.mhp}` : (G.dex.scan[t.mid] ? `${Math.round(t.hp)}/${t.mhp}` : ''),
                sub: t.side === 'e' && G.dex.scan[t.mid] ? weakText(t) : null,
                onclick: () => this.commit({ ...bc.pick.cmd, tgt: t.key }),
            })), opt({ label: '← Back', onclick: () => { bc.sub = bc.pick.from; this.sig = ''; } })));
            const first = list[0];
            if (first) this.view.target = first.key;
            return box;
        }
        box.append(h('div.bcmd',
            opt({ icon: icon(weaponIcon(G, hero), 20), label: 'Attack', onclick: () => this.chooseTarget({ kind: 'attack' }, 'foe') }),
            opt({ icon: icon('rune', 20), label: 'Skills', onclick: () => { bc.sub = 'skill'; this.sig = ''; } }),
            opt({ icon: icon('potion', 20), label: 'Items', onclick: () => { bc.sub = 'item'; this.sig = ''; } }),
            opt({ icon: icon('heavy', 20), label: 'Defend', onclick: () => this.commit({ kind: 'defend' }) }),
            opt({ label: 'Flee', disabled: !B.canFlee, onclick: () => this.commit({ kind: 'flee' }) }),
            opt({ label: 'Auto', sub: 'this round', onclick: () => this.autoRest() }),
            opt({ label: 'Auto-battle', sub: 'this whole fight', onclick: () => { this.autoBattle = true; this.sig = ''; } }),
            bc.k > 0 ? opt({ label: '← Back', onclick: () => this.battleBack() }) : null));
        return box;
    }
    chooseTarget(cmd, tgt) {
        const bc = this.bc;
        this.audio.blip('ok');
        if (['foe', 'ally', 'ko'].includes(tgt)) {
            bc.pick = { cmd, tgt, from: bc.sub };
            bc.sub = 'target';
            this.sig = '';
            return;
        }
        this.commit(cmd);
    }
    commit(cmd) {
        const bc = this.bc;
        const key = bc.order[bc.k];
        bc.cmds[key] = { u: key, ...cmd };
        if (cmd.kind === 'item') bc.used[cmd.item] = (bc.used[cmd.item] || 0) + 1;
        bc.sub = null; bc.pick = null;
        bc.k++;
        this.audio.blip('ok');
        if (bc.k >= bc.order.length) this.submitRound(Object.values(bc.cmds));
        this.sig = '';
    }
    battleBack() {
        const bc = this.bc;
        if (!bc) return;
        if (bc.sub) { bc.sub = bc.sub === 'target' ? bc.pick?.from || null : null; this.sig = ''; return; }
        if (bc.k > 0) { bc.k--; const key = bc.order[bc.k]; const c = bc.cmds[key]; if (c?.kind === 'item') bc.used[c.item]--; delete bc.cmds[key]; this.sig = ''; }
    }
    autoRest() {
        const G = this.G;
        const auto = autoBattle(G);
        const bc = this.bc;
        for (const c of auto) if (!bc.cmds[c.u] && bc.order.includes(c.u)) bc.cmds[c.u] = c;
        this.submitRound(Object.values(bc.cmds));
    }
    submitRound(cmds) {
        this.view.pick = null; this.view.target = null;
        this.bc = null;
        this.act({ t: 'round', cmds });
        this.sig = '';
    }
    onStageTap(e) {
        const G = this.G;
        if (!G || this.sheets.open || this.topScreen()) return;
        const m = mode(G);
        if (m === 'scene') { this.nextLine(); return; }
        if (m === 'talk') { this.closeTalk(); return; }
        if (m === 'fishing') { this.strike(); return; }
        if (m === 'battle' && G.battle.phase === 'over' && !this.view.busy()) { this.endBattle(); return; }
        const r = e.currentTarget.getBoundingClientRect();
        const u = (e.clientX - r.left) / r.width, v = (e.clientY - r.top) / r.height;
        if (this.onFoot(G, m)) {
            if (m === 'dungeon') {
                // 1.0.7: a tap on the corner map opens the big one; any tap closes it (1.1.0: and walks to the place tapped)
                const x = u * W, y = v * H, q = this.view.mapRect, pad = Math.max(0, (44 / (r.width / W) - (q?.h || 0)) / 2);
                if (this.view.bigMap) {
                    this.toggleMap(false);
                    const D = G.dun, s = (q.w - 2) / D.w, tx = Math.floor((x - q.x - 1) / s), ty = Math.floor((y - q.y - 1) / s);
                    if (tx >= 0 && ty >= 0 && tx < D.w && ty < D.h && D.seen[ty * D.w + tx]) this.walkTo({ x: tx, y: ty });
                    return;
                }
                if (q && x >= q.x - pad && x <= q.x + q.w + pad && y >= q.y - pad && y <= q.y + q.h + pad) { this.toggleMap(true); return; }
            }
            const hit = this.view.tileAt(u, v);
            if (hit && m === 'town') hit.door = this.view.buildingAt(hit.px, hit.py);
            this.walkTo(hit);
            return;
        }
        if (m !== 'battle' || !this.bc || this.view.busy()) return;
        const x = u * W, y = v * H;
        // the unit under the finger
        let best = null, bd = 1e9;
        for (const u of G.battle.units) {
            const p = this.view.unitPos(u.key);
            if (!p) continue;
            const d = Math.hypot(p.x - x, p.y - p.h / 2 - y);
            if (d < Math.max(24, p.h * 0.6) && d < bd) { bd = d; best = u; }
        }
        if (!best) return;
        const bc = this.bc;
        if (bc.sub === 'target') {
            const ok = bc.pick.tgt === 'foe' ? best.side === 'e' && best.alive : bc.pick.tgt === 'ko' ? best.side === 'p' && !best.alive : best.side === 'p' && best.alive;
            if (ok) this.commit({ ...bc.pick.cmd, tgt: best.key });
        } else if (!bc.sub && best.side === 'e' && best.alive) this.commit({ kind: 'attack', tgt: best.key });
    }
    resultsBox(G) {
        const R = G.battle.result;
        const box = h('div');
        if (R.how === 'lose') {
            box.append(h('h2', 'The party has fallen…'), h('p.dim', 'Darkness. Then, faintly, the smell of Maribel\'s kettle.'));
        } else if (R.how === 'fled') {
            box.append(h('h2', 'You got away!'));
        } else {
            box.append(h('h2', 'Victory!'));
            box.append(h('div', `${fmt(R.xp)} XP · ${fmt(R.cp)} CP · `, h('span.gold', `${fmt(R.gold)} G`)));
            const drops = {};
            for (const d of R.drops) drops[d] = (drops[d] || 0) + 1;
            const got = Object.entries(drops).map(([id, n]) => `${nameItem(id)}${n > 1 ? ` ×${n}` : ''}`);
            for (const uid of R.gear) { const g = G.gear.find((x) => x.uid === uid); if (g) got.push(itemName(g.id)); }
            if (got.length) box.append(h('div.small', 'Found: ', got.join(', ')));
            for (const up of R.ups) { const hero = heroBy(G, up.hid); if (hero) box.append(h('div.good.small', `${hero.name} is now level ${up.lv}!`)); }
        }
        box.append(h('div.list', { style: { marginTop: '8px' } }, opt({ label: 'Continue', onclick: () => this.endBattle() })));
        return box;
    }
    endBattle() {
        this.view.lastBattle = null;
        this.bc = null;
        this.autoBattle = false;       // "until it ends": one fight, never the next one
        this.act({ t: 'battleEnd' });
        this.sig = '';
    }
}

// ------------------------------------------------------------------ helpers
function cap(s) { return s ? s[0].toUpperCase() + s.slice(1) : s; }
/** A chest's loot entry ({ id, n } | { gear: uid } | { gold }) or a bare item id, in words. */
function nameItem(x) {
    if (typeof x === 'string') return nameOf(x);
    if (x.gold) return `${fmt(x.gold)} gold`;
    if (x.gear != null) { const g = currentG?.gear.find((q) => q.uid === x.gear); return g ? gearName(g) : 'a piece of gear'; }
    return `${nameOf(x.id)}${x.n > 1 ? ` ×${x.n}` : ''}`;
}
let currentG = null;
function where(G) {
    if (G.dun) { const D = G.dun; return `${DUNGEONS[D.d].name} · ${D.endless ? `Echo B${D.floor}` : D.floor >= BOSS_FLOOR ? 'Sanctum' : `B${D.floor}`}${D.torch > 0 ? ` · torch ${D.torch}` : ''}`; }
    if (G.loc.at === 'town') return TOWNS[G.loc.town].name;
    if (G.loc.at === 'world') return NODES[G.loc.node].name;
    return '';
}
function gateHint(gate) {
    return {
        sage_forest: 'Free the forest sage first', skylark: 'Only a sky-skiff could reach it', sage_sky: 'Free the sky sage first',
        six_sages: 'Free all six sages first', ending: 'Silence the Hush first',
    }[gate] || 'Closed';
}
function weakText(u) {
    const parts = [];
    if (u.weak?.length) parts.push('weak: ' + u.weak.map((e) => EL_NAME[e]).join(', '));
    if (u.resist?.length) parts.push('resists: ' + u.resist.map((e) => EL_NAME[e]).join(', '));
    if (u.absorb?.length) parts.push('absorbs: ' + u.absorb.map((e) => EL_NAME[e]).join(', '));
    return parts.join(' · ');
}
function weaponIcon(G, hero) {
    const g = hero.eq.weapon != null ? G.gear.find((x) => x.uid === hero.eq.weapon) : null;
    if (!g) return 'fist';
    const t = g.id.replace(/\d+$/, '');
    return ['sword', 'axe', 'spear', 'dagger', 'bow', 'staff', 'wand', 'mace', 'fist'].includes(t) ? t : 'sword';
}
export { where, sagesFreed as _sagesFreed, activeParty as _activeParty };
