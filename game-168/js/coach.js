// Broadside Bay — the tutorial. Two parts, both UI only (the sim never knows):
//
// 1. The coach: a big panel over the first battle that walks a new captain through it one tap at a time
//    (pick a sailor, place them on the starred tile, the second sailor, Set Sail!), pointing at the thing to
//    tap. It never blocks play. In later battles the same panel warns when a lane has nobody covering it.
// 2. "NEW!" cards: a sheet that pauses the game the first time something new turns up (the chart, moving crew,
//    the wave countdown, hiring, level-ups, knockouts, each kind of foe, each boss, rewards, ports, a new act).
//
// What has been shown is remembered in localStorage; Settings → "Replay tutorial" forgets it.

import { COLS, ROWS } from './config.js';
import { CREW } from './sim/data/crew.js';
import { ENEMIES, BOSS_BY_ACT } from './sim/data/enemies.js';
import { gridFor, placeable } from './sim/grid.js';
import { crewStats } from './sim/stats.js';
import { occupied } from './sim/battle.js';
import { tileScore } from './sim/bot.js';
import { roomForCrew } from './sim/run.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ACT_NAMES = { 2: 'Siren Straits', 3: 'The Kraken Deep' };
const cheapest = Math.min(...Object.values(CREW).map((c) => c.cost));

/** How to beat each foe, for its card. */
const FOE_TIPS = {
    rowboat: 'Rows along the <b>sea lane</b> toward your treasure. Any ship or shore gunner in range will sink it.',
    cutlass: 'Marches up the <b>beach lane</b> and slashes shore crew who stand right beside it. Keep your gunners a tile or two back from the lane.',
    shark: '<b>Fast!</b> Twice the speed of a rowboat, but thin-skinned. Guns near the start of the sea lane get the longest shot at it.',
    monkey: 'Sprints up the beach and <b>blows up</b> next to the first crew member it reaches. Shoot it down before it gets close.',
    jelly: 'Slow and squishy, but it <b>splits into two Jellets</b> when popped. Splash damage from a Galleon or Bomb Ketch cleans up the pieces.',
    mermaid: 'Hurls balls of water at <b>ships</b> that come close. Shore crew can shoot her safely, and a long-range ship can outreach her.',
    siren: 'Her song <b>charms</b> crew in range, so they stop firing for a moment. Long-range crew can hit her from outside the song.',
    brig_e: 'An <b>elite</b> warship: armor takes 3 off every hit, and it fires back. Big hitters like the Galleon and Rolling Cannon punch through.',
    ghost: 'Turns <b>see-through</b> every few seconds and can\'t be hit while it does. Stack plenty of guns on its lane.',
    crab: '<b>Armor 4</b> shrugs off little shots. Bring the big guns: Rolling Cannon, Galleon, Bomb Ketch. Harpoons do double damage to beasts.',
    skeleton: 'Rattles back to its feet <b>half the time</b> after it falls. Keep firing until it stays down.',
    captain_e: 'An <b>elite</b> captain. Pirates near him march faster, and his pistol picks off shore crew.',
    blackgill: 'A huge galleon. His <b>broadsides</b> hit crew within three tiles, and he sends out rowboats. A boss that reaches the hoard takes a big bite and circles round for another pass, so <b>move your ships along his lane</b> to keep pounding him.',
    morwenna: 'She <b>charms</b> crew in her song, calls up mermaids and <b>heals</b> foes around her. Sink her escorts fast and keep your guns on her.',
    kraken: 'His tentacles <b>slam</b> crew within four tiles and stun them, and he calls in sharks. Spread your crew out and hit him from range.',
};

const CARDS = {
    chart: { title: 'The Sea Chart', img: 'art/ui/icons.webp', icon: 12, text: 'This is your voyage. Tap a stop to sail there: <b>⚔️ battles</b> pay doubloons, <b>☠️ elites</b> are tougher with better spoils, <b>📜 events</b>, <b>💎 treasure</b> and <b>⚓ ports</b> to hire, shop and train. A <b>boss</b> waits at the end of each act.' },
    between: { title: 'Between Waves', img: 'art/crew/sloop.webp', text: '<ul><li><b>Move your crew:</b> tap one on the field, then another green tile. They sail or walk there (and don\'t shoot on the way).</li><li><b>Call the next wave early</b> with the button at the top for bonus doubloons, or let the timer run out while you get ready.</li></ul>' },
    hire: { title: 'Hire More Hands', img: 'art/crew/gunner.webp', text: 'You have doubloons to spend! Tap <b>＋ Hire</b> in the crew dock any time, even mid-wave. New sailors join on the bench: tap them, then a green tile.' },
    levelup: { title: 'Level Up!', text: '' },
    ko: { title: 'Knocked Out!', text: '' },
    reward: { title: 'Spoils of Victory', img: 'art/ui/icons.webp', icon: 14, text: 'Every win pays out. Pick <b>one</b> of the spoils: a <b>trinket</b> lasts the whole voyage, a <b>recruit</b> joins free, or take doubloons or experience for the whole crew.' },
    port: { title: 'Port of Call', img: 'art/ui/icons.webp', icon: 13, text: 'Spend your doubloons: hire sailors at the <b>tavern</b>, buy trinkets, <b>repair the hoard</b> at the shipwright and <b>train</b> crew a level. Set sail when you\'re done.' },
};

function read(key) { try { const s = localStorage.getItem(key); return s ? JSON.parse(s) : null; } catch { return null; } }
function write(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch { /* blocked */ } }

export class Coach {
    constructor({ ui, view, audio, key }) {
        this.ui = ui; this.view = view; this.audio = audio;
        this.key = key;
        const s = read(key);
        this.seen = new Set(Array.isArray(s) ? s : []);
        this.on = true;                // the tests switch it off to let the bot sail
        this.queue = [];               // cards waiting for a quiet moment
        this.fightT = 0;               // how long the "your crew fire on their own" step has shown
        this.glowEl = null;
        this.panelKey = '';
        $('tip-ok').addEventListener('click', () => { audio.ui('close'); ui.closeScreen('tip'); });
        $('coach-skip').addEventListener('click', () => {
            audio.ui('close');
            for (const k of ['intro', 'chart', 'between', 'hire', 'reward', 'port']) this.seen.add(k);
            this.save();
            this.queue = this.queue.filter((c) => !c.skippable);
            if (this.ui.top() === 'tip') this.ui.closeScreen('tip');
        });
    }

    save() { write(this.key, [...this.seen]); }
    reset() { this.seen.clear(); this.queue = []; this.save(); }
    has(k) { return this.seen.has(k); }

    /** Queue a card once, ever. */
    card(k, c) {
        if (!this.on || this.seen.has(k) || this.queue.some((q) => q.k === k)) return;
        this.queue.push({ k, ...CARDS[k], ...c });
    }

    // ------------------------------------------------------------------ events and screens
    onEvents(G, events) {
        for (const e of events) {
            if (e.type === 'battleStart') {
                this.fightT = 0;
                if (e.kind === 'boss') this.foe(BOSS_BY_ACT[G.act]);
                if (G.stats.battles >= 1 && roomForCrew(G) && G.gold >= cheapest) this.card('hire');
            } else if (e.type === 'spawn' && FOE_TIPS[e.id]) this.foe(e.id);
            else if (e.type === 'waveClear' && e.n < e.of) this.card('between', { skippable: true });
            else if (e.type === 'levelup' && G.screen === 'battle') {
                const c = G.roster.find((m) => m.id === e.uid);
                if (c) this.card('levelup', { img: `art/crew/${c.type}.webp`, text: `<b>${esc(c.name)}</b> reached level ${e.lv}! Crew earn experience by hitting foes. Tap the sailor with the <b>!</b> in the dock and pick one of two <b>perks</b>. Menus pause the battle, so take your time.` });
            } else if (e.type === 'ko') {
                const c = G.roster.find((m) => m.id === e.uid);
                if (c) this.card('ko', { img: `art/crew/${c.type}.webp`, text: `Some foes fight back, and <b>${esc(c.name)}</b> has run out of health. Knocked-out crew can't shoot or move, but they climb back aboard after a few seconds, or when the next wave starts. Keep crew out of reach of the foes that hit back.` });
            } else if (e.type === 'act' && ACT_NAMES[e.act]) {
                this.card('act' + e.act, { title: `Act ${e.act}: ${ACT_NAMES[e.act]}`, img: `art/foe/${BOSS_BY_ACT[e.act]}.webp`, text: `The voyage sails into rougher water: new foes, tougher waves and a new boss, <b>${esc(ENEMIES[BOSS_BY_ACT[e.act]].name)}</b>. Your crew keep their levels, perks and trinkets.` });
            }
        }
    }
    foe(id) {
        const E = ENEMIES[id];
        this.card('foe:' + id, { title: (E.boss ? 'Boss: ' : E.elite ? 'Elite: ' : 'New foe: ') + E.name, img: `art/foe/${id}.webp`, foe: true, text: FOE_TIPS[id] });
    }
    onScreen(scr) {
        if (scr === 'chart') this.card('chart', { skippable: true });
        else if (scr === 'reward') this.card('reward', { skippable: true });
        else if (scr === 'port') this.card('port', { skippable: true });
    }

    /** Show the next card when nothing else is open. Returns true while one is showing. */
    pump(canShow) {
        if (this.ui.top() === 'tip') return true;
        if (!canShow || !this.queue.length || this.ui.overlayOpen()) return false;
        const c = this.queue.shift();
        this.seen.add(c.k); this.save();
        const img = $('tip-img');
        if (c.icon !== undefined) {
            img.hidden = true;
            $('tip-ico').hidden = false;
            $('tip-ico').style.backgroundPosition = `${(c.icon % 4) * 100 / 3}% ${Math.floor(c.icon / 4) * 100 / 3}%`;
        } else {
            $('tip-ico').hidden = true;
            img.hidden = !c.img;
            if (c.img) img.src = c.img;
        }
        $('tip').classList.toggle('foe', !!c.foe);
        $('tip-title').textContent = c.title;
        $('tip-text').innerHTML = c.text;
        this.audio.ui('open');
        this.ui.openScreen('tip');
        return true;
    }

    // ------------------------------------------------------------------ the coach panel (every frame)
    /** What the panel says now, and what it points at: { text, el, tile, warn }, or null. */
    step(G, scr, sel, dt) {
        if (!this.on || scr !== 'battle' || !G || !G.battle) return null;
        const B = G.battle;
        if (B.done) return null;
        const placed = new Set(B.units.map((u) => u.uid));
        const intro = !this.seen.has('intro') && G.act === 1 && G.stats.battles === 0;
        if (intro) {
            if (B.wave === 0) {
                const s = sel && G.roster.find((c) => c.id === sel.uid);
                if (s && !placed.has(s.id)) {
                    const ship = CREW[s.type].kind === 'ship';
                    return {
                        n: 2, tile: this.bestTile(G, s),
                        text: `<b>Now tap the ★ tile</b> to put ${esc(s.name)} there. ${ship ? 'Ships sail on <b>open water</b>' : 'Shore crew stand on <b>sand</b>'}, and nobody may block the foes' lanes. Every green tile works; the star is in range of the most lane.`,
                    };
                }
                if (s) return { n: 2, text: `Tap another green tile to move <b>${esc(s.name)}</b>, or ✕ to keep them where they are.` };
                const bench = G.roster.find((c) => !placed.has(c.id));
                if (bench) {
                    const first = placed.size === 0;
                    return {
                        n: 1, el: `#dock-crew .mate[data-uid="${bench.id}"]`,
                        text: first
                            ? `<b>Welcome aboard, Captain!</b> Raiders are coming for the island's treasure. First, <b>tap ${esc(bench.name)}</b> in your crew dock to pick them.`
                            : `Well placed! Now <b>tap ${esc(bench.name)}</b>, your ${CREW[bench.type].kind === 'ship' ? 'ship' : 'shore crew'}, to put them to work too.`,
                    };
                }
                return { n: 3, el: '#btn-wave', text: 'All hands at their posts! Press <b>Set Sail!</b> to bring on the first wave. (Spare doubloons? <b>＋ Hire</b> adds crew any time.)' };
            }
            this.fightT += dt;
            if (this.fightT < 9) return { n: 4, text: '<b>Your crew fire on their own!</b> Foes follow the lanes to your treasure, and each one that gets through takes a bite out of the <b>hoard</b> (top). Sink them all to win.' };
            this.seen.add('intro'); this.save();
            return null;
        }
        // later battles: warn while a lane has nobody of its kind on the field, before the first wave
        if (B.wave === 0 && placed.size > 0 && !sel) {
            const kinds = new Set(gridFor(B.map).lanes.map((l) => l.kind));
            const have = new Set(B.units.map((u) => crewStats(G, G.roster.find((c) => c.id === u.uid)).kind));
            if (kinds.has('land') && !have.has('land')) return { warn: true, text: '<b>Nobody is guarding the beach lane!</b> Place shore crew on the sand, or hire some with <b>＋ Hire</b>.' };
            if (kinds.has('sea') && !have.has('ship')) return { warn: true, text: '<b>Nobody is guarding the sea lane!</b> Place a ship on the water, or hire one with <b>＋ Hire</b>.' };
        }
        return null;
    }

    bestTile(G, c) {
        const B = G.battle, grid = gridFor(B.map), st = crewStats(G, c);
        let best = null, bs = -1;
        for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
            if (!placeable(grid, st.kind, x, y) || occupied(B, x, y)) continue;
            const s = tileScore(grid, st, x, y);
            if (s > bs) { bs = s; best = { x, y }; }
        }
        return best;
    }

    /** Draw the panel, glow its target and place both clear of what the player needs to see. */
    frame(G, scr, sel, dt) {
        const st = this.step(G, scr, sel, dt);
        const panel = $('coach');
        this.view.coachTile = st && st.tile ? st.tile : null;
        const el = st && st.el ? document.querySelector(st.el) : null;
        if (el !== this.glowEl) { this.glowEl?.classList.remove('coach-glow'); this.glowEl = el; }
        if (el && !el.classList.contains('coach-glow')) el.classList.add('coach-glow');
        this.current = st;
        if (!st) { panel.hidden = true; this.panelKey = ''; return; }
        if (this.panelKey !== st.text) {
            this.panelKey = st.text;
            $('coach-text').innerHTML = st.text;
            $('coach-step').textContent = st.n ? `Step ${st.n} of 4` : '';
            $('coach-step').hidden = !st.n;
            $('coach-skip').hidden = !st.n;
            panel.classList.toggle('warn', !!st.warn);
            panel.hidden = false;
            panel.classList.remove('pop'); void panel.offsetWidth; panel.classList.add('pop');
        }
        this.place(panel, st, el);
    }

    place(panel, st, el) {
        const v = this.view;
        const fw = COLS * v.ts, fh = ROWS * v.ts;
        const fx = v.ox, fy = v.oy;
        const w = Math.min(560, Math.max(240, fw - 8));
        panel.style.width = w + 'px';
        const ph = panel.offsetHeight;
        const hud = $('hud').getBoundingClientRect(), dock = $('dock').getBoundingClientRect();
        const hudTop = hud.height > hud.width ? 0 : hud.bottom;       // a side column takes no height
        const dockTop = dock.height > dock.width ? v.h : dock.top;
        let left = fx + (fw - w) / 2, top;
        // on a tall phone there is room above and below the field: take the side nearer the target
        const er = el ? el.getBoundingClientRect() : null;
        const above = fy - hudTop >= ph + 12, below = dockTop - (fy + fh) >= ph + 12;
        const wantAbove = er ? er.top + er.height / 2 < fy + fh / 2 : false;
        if (above && (wantAbove || !below)) top = fy - ph - 8;
        else if (below) top = fy + fh + 8;
        else {
            // over the field: the half away from what it points at
            const ty = st.tile ? fy + (st.tile.y + 0.5) * v.ts : el ? el.getBoundingClientRect().top : fy + fh;
            top = ty > fy + fh / 2 ? fy + 6 : fy + fh - ph - 6;
        }
        panel.style.left = Math.round(Math.max(4, left)) + 'px';
        panel.style.top = Math.round(Math.max(4, top)) + 'px';
        // the arrow points at the target: the dock, the button, or the starred tile
        let arrow = '';
        const r = el ? el.getBoundingClientRect() : null;
        const tx = r ? r.left + r.width / 2 : st.tile ? fx + (st.tile.x + 0.5) * v.ts : null;
        const ty = r ? r.top + r.height / 2 : st.tile ? fy + (st.tile.y + 0.5) * v.ts : null;
        if (tx !== null) {
            // sideways when the target is off to one side of the panel (a phone on its side), else up or down
            if (tx > left + w) arrow = '👉';
            else if (tx < left) arrow = '👈';
            else arrow = ty > top + ph / 2 ? '👇' : '👆';
        }
        const a = $('coach-arrow');
        if (a.textContent !== arrow) a.textContent = arrow;
    }
}
