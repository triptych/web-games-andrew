// Ink Against the Void: entry point. Holds the game, routes every press, hands battle events to the stage and everything else
// to the screens. ?debug=1 exposes window.__iv for the dev harnesses; &fast=N speeds the shows up.
import { VERSION, SAVE_KEY, MAX_FRAME, DIFFICULTY } from './config.js';
import { newGame, newScroll, act, pass } from './sim/game.js';
import { settings, slot, storageAvailable } from './save.js';
import { Audio } from './audio.js';
import { Stage, loadPuppet, heroRef } from './view/stage.js';
import { BattleUI } from './ui/battle.js';
import { HomeUI } from './ui/home.js';
import { RoadUI } from './ui/road.js';
import { CampUI } from './ui/camp.js';
import { Cinematic, ShowUI } from './ui/show.js';
import { $, $$, esc, txt, ic, num, por, openSheet, closeSheet, closeAll, topSheet, redraw, sheets, toast, talk, draw } from './ui/core.js';
import { PROLOGUE, AFTER_REGION, AFTER_NEAR, FINAL_BEFORE, TRIAL_SAY, PRAISE } from './sim/data/story.js';
import { COMPANIONS } from './sim/data/companions.js';
import { REALMS, INSIGHTS, MATS, STATIONS, ARTS, CHARMS, TEAS, MEALS } from './sim/data/base.js';
import { SKILLS } from './sim/data/skills.js';
import { MARKS, BOONS, KEEPSAKES } from './sim/data/marks.js';
import { FOES } from './sim/data/foes.js';
import { REGIONS, RULES } from './sim/data/regions.js';
import { goalDone } from './sim/game.js';
import { realmOf } from './sim/stats.js';
import { battleMove, lifeMove } from './sim/bot.js';
import { setupCloudSave } from '../../lib/core/cloud-ui.js';

const q = new URLSearchParams(location.search), DEBUG = q.get('debug') === '1', FAST = DEBUG ? Math.max(1, Math.min(40, +(q.get('fast') || 1))) : 1;
const app = window.__app = {
    G: null, set: settings.load(), audio: new Audio(), mode: 'title', fast: FAST, seen: {},
    heroPor() { const h = heroRef(this.G); return h === 'hero-warrior' ? 'art/por/hero-warrior.webp' : h === 'hero-healer' ? 'art/por/hero-healer.webp' : 'art/por/hero.webp'; },
    heroPup() { return heroRef(this.G); },
    view(id) { if (id !== this.mode) this.audio.hush(); for (const v of $$('.view')) v.hidden = v.id !== id; this.mode = id; },
    /** One simulation command, its events, and the screen that follows. hold: the caller refreshes later. */
    do(cmd, { hold = false } = {}) { const ok = act(this.G, cmd); if (ok) { this.flush(); if (!hold) this.refresh(); if (!this.G.B) this.save(); } return ok; },
    save() { if (this.G) { slot.save(this.G); cloud?.autosave(); } },
};
delete window.__app; if (DEBUG) window.__iv = app;
app.audio.setVolumes({ sfx: app.set.sfx, music: app.set.music, voice: app.set.voice });
const bui = app.bui = new BattleUI(app);
const stage = app.stage = new Stage($('#view'), { onUnit: (id) => bui.unit(id), onEvent: (e) => { app.audio.battle(e, stage.vm); bui.event(e); }, onLayout: () => bui.layout() });
const home = app.home = new HomeUI(app), road = app.road = new RoadUI(app), camp = app.camp = new CampUI(app), cine = app.cine = new Cinematic(app), show = app.show = new ShowUI(app);
const cloud = setupCloudSave({ game: 'game-193', keys: SAVE_KEY, version: VERSION, summary: (s) => `${esc(s.data.name)}, level ${s.data.hero.level}`, flush: () => { if (app.G) slot.save(app.G); } });

// ------------------------------------------------------------------ events that are not part of a battle
app.flush = function () {
    const G = this.G, ev = G.events.splice(0); if (!ev.length) return;
    for (const e of ev) this.seen[e.type] = (this.seen[e.type] || 0) + 1;
    const at = ev.findIndex((e) => e.type === 'battle'); let fight = [];
    const BT = new Set(['battle', 'round', 'act', 'hit', 'miss', 'spill', 'cut', 'collapse', 'getup', 'head', 'flow', 'character', 'heal', 'shield', 'status', 'cleanse', 'brace', 'tea', 'release', 'fall', 'flee', 'kneel', 'rise', 'half', 'say', 'foesturn', 'foeact', 'charge', 'hurt', 'down', 'revive', 'unbroken', 'turncolour', 'vanish', 'swift', 'procession', 'summon', 'won', 'lost', 'late', 'qi', 'momentum', 'encore', 'reaim', 'rule', 'walker']);
    for (const e of ev) if (BT.has(e.type)) fight.push(e); else this.note(e);
    if (at >= 0) { fight = ev.slice(at).filter((e) => BT.has(e.type)); this.enter(fight); }
    if (fight.length) stage.play(fight);
};
app.enter = function (evs) {
    const G = this.G, B = G.B; closeAll(); this.view('battle'); stage.speed = this.set.speed * FAST; stage.calm = this.set.calm || matchMedia('(prefers-reduced-motion: reduce)').matches; $('#toasts').innerHTML = ''; stage.begin(G, evs); bui.begin(); this.ended = false;
    this.audio.play(B.units.some((u) => u.ref === 'void1' || u.ref === 'void2') ? 'void' : B.kind === 'boss' || B.kind === 'trial' ? 'boss' : ['battle', 'battle', 'battle', 'battle2', 'battle2', 'battle3', 'battle3', 'battle4'][+B.bg] || 'battle');
    const lord = B.units.find((u) => u.boss); if (lord && ['nian', 'leshy', 'umibozu', 'ifrit', 'fenrir', 'orochi'].includes(lord.ref) && evs.length) this.audio.fx('lord-' + lord.ref, { delay: 1.1, vol: 0.9 }); else if (evs.length) this.audio.fx('clapper', { vol: 0.6 });
    if (B.kind === 'trial') { this.audio.say('trial'); bui.shout(TRIAL_SAY[Math.min(6, realmOf(G))], 3200); }
};
const feel = { build: 'build', temper: 'metal', carve: 'wood', cook: 'fire', brew: 'water', learn: 'scroll', deepen: 'scroll', tech: 'brush', level: 'heal', node: 'gong', perk: 'build', insight: 'gong', collect: 'coins', goal: 'coins', bought: 'coins', gift: 'heal', mark: 'brush', helper: 'release', step: 'scroll', setout: 'curtain', realm: 'break' };
app.note = function (e) {
    const G = this.G, a = this.audio; if (feel[e.type]) a.fx(feel[e.type], { vol: 0.7 });
    if (e.type === 'art') { (this.arts ||= {})[e.k] = e.lv; clearTimeout(this.artT); this.artT = setTimeout(() => { const a2 = this.arts; this.arts = null; if (a2 && this.mode !== 'battle') toast(Object.entries(a2).map(([k, l]) => `${ic(ARTS[k].icon)} ${ARTS[k].name} ${l}`).join(' &nbsp; ')); }, 500); }
    if (e.type === 'level') toast(`Level ${e.level}. ${e.level % 5 === 0 ? 'You stand at a gate.' : 'The world leans in a little.'}`);
    if (e.type === 'collect' && e.h >= 1) this.away = e;
    if (e.type === 'goal') { G.flags.praise = (G.flags.praise || 0) + 1; toast(`${txt(PRAISE[G.flags.praise % PRAISE.length])}<br><small>${Object.entries(e.got).map(([k, v]) => `${ic(MATS[k].icon)} ${num(v)}`).join(' &nbsp; ')}</small>`); }
    if (e.type === 'seal') toast(`A seal on the Endless Scroll: the ${e.n}${(e.n % 100 > 10 && e.n % 100 < 14) ? 'th' : ['th', 'st', 'nd', 'rd'][e.n % 10] || 'th'}. +2% harm, HP and healing, for good.`);
    if (e.type === 'keepsake') toast(`You keep <b>${KEEPSAKES[e.who][e.i].name}</b>.`);
    if (e.type === 'temper' && e.n) toast(`Every blade and brush is now +${e.n}`);
    if (e.type === 'gift') toast(`${COMPANIONS[e.id].name} is pleased, and hides it badly.`);
    if (e.type === 'rested') toast({ sleep: 'You sleep like stones.', talk: 'The tea goes cold. Nobody minds.', train: 'Blisters. Good ones.' }[e.how]);
    if (e.type === 'realm') this.realm = e.realm;
    if (e.type === 'trialfail') toast('Your shadow bows, not unkindly, and shows you out. Most of the karma comes back.');
    if (e.type === 'void2') this.void2 = true;
    if (e.type === 'ending') G.flags.show = ['ending', e.kind];
    if (e.type === 'wedding') G.flags.show = ['wedding', e.id];
};

// ------------------------------------------------------------------ which screen
app.refresh = function () {
    const G = this.G; if (!G) { title(); return; }
    if (G.B) { if (this.mode !== 'battle') this.enter([]); bui.refresh(); redraw(); return; }
    stage.end();
    if (this.mode === 'show' && show.next) return;
    if (G.flags.show) { const [what, which] = G.flags.show; closeAll(); show[what](which, () => { G.flags.show = null; if (what === 'wedding') this.audio.play('home'); this.save(); this.refresh(); }); return; }          // kept in the save until it has been seen to the end
    if (G.camp) { if (this.mode !== 'camp') { closeAll(); camp.begin(); camp.choosing = false; this.view('camp'); this.audio.play('camp'); const j = G.camp.joined; if (j.length && !topSheet()) talk(this, j.flatMap((id) => [{ who: id, text: COMPANIONS[id].join[0], vo: id + '-join' }, { who: null, text: `**${COMPANIONS[id].name}** will walk with you. ${COMPANIONS[id].passive.name}: ${COMPANIONS[id].passive.desc}`.replace(/\*\*/g, '*') }]), () => camp.render(), { names: Object.fromEntries(j.map((id) => [id, COMPANIONS[id].name])), last: 'Sit down' }); } camp.render(); return; }
    if (G.J) { if (this.mode !== 'road') { closeAll(); this.view('road'); this.audio.play('title'); } road.render(); redraw(); return; }
    if (this.mode !== 'home') { closeAll(); this.view('home'); this.audio.play('home'); }
    home.render(); redraw(); homeStory();
};
function homeStory() {
    const G = app.G; if (cine.on) return;
    if (app.away && !['talk', 'insight'].includes(topSheet()?.id)) { const e = app.away; app.away = null; awaySheet(e); return; }
    if (topSheet()) return;
    if (!G.flags.prologue) { talk(app, PROLOGUE, () => { app.do({ t: 'prologue' }); app.save(); }, { last: 'Go and see about the cucumbers' }); return; }
    if (G.pendingInsight) { const r = G.pendingInsight; app.audio.fx('break'); openSheet('insight', () => ({ title: REALMS[r].name, body: `<div class="talk"><img src="art/pup/${app.heroPup()}.webp" alt="" style="object-fit:contain;aspect-ratio:3/4;background:rgba(255,250,238,.6)"><div><p style="font-size:1.12rem">${txt(REALMS[r].say)}</p><p class="dim">Your shadow walks behind you now, where shadows go. One insight stays with you. Choose it.</p></div></div><div class="pick" style="grid-template-columns:1fr 1fr">${INSIGHTS[r].map((i) => `<button class="btn r2" data-do='${JSON.stringify({ t: 'insight', id: i.id })}' data-k="${i.id}"><div><span class="brush">${i.name}</span><p>${i.desc}</p></div></button>`).join('')}</div>` }), { modal: true }); return; }
    if (!G.flags.tut1 && G.flags.prologue && !G.stats.journeys) {
        G.flags.tut1 = true; const f = G.flags, kappa = f.bowed && f.kappa === 'freed' ? 'You bowed to it, and it bowed back, and then you let it go. Hm. *Good.* That is half of the art, and the half nobody practises.' : f.bowed ? 'You bowed to it, and it bowed back. That is the *first* half of the art. We will work on what you do after.' : f.kappa === 'freed' ? 'You let it go. Hm. *Good.* Next time bow first. It makes a great deal of difference to a kappa.' : 'Well. The cucumbers are safe. Nobody in that field had any manners whatsoever.';
        talk(app, [{ who: 'shou', text: kappa }, { who: 'mei', text: 'I\'m Mei. I patch people up. You look like you\'ll keep me busy.', vo: 'mei-join' }, { who: 'shou', text: 'She goes with you. When there is karma in your bowl, sit and *cultivate*. When there is timber, build. Whatever you build here works while you are gone, or asleep, for as long as one stick of incense burns: twenty-five hours.' }], null, { names: { mei: 'Mei Lian' }, last: 'Yes, Grandmother' }); app.save(); return;
    }
    for (let r = 1; r <= 6; r++) if (G.flags['near' + r]) { G.flags['near' + r] = false; talk(app, AFTER_NEAR[r], null, { last: 'Yes, Grandmother' }); app.save(); return; }
    for (let r = 1; r <= 6; r++) if (G.flags['after' + r]) { G.flags['after' + r] = false; talk(app, AFTER_REGION[r], null, { last: 'Yes, Grandmother' }); app.save(); return; }
}
/** Coming home to a gathered clock: what there is, and who did it. */
function awaySheet(e) {
    openSheet('away', () => ({ cls: 'narrow', title: e.h >= 24.9 ? 'The incense has burned right down' : 'While you were away', body: `<p class="dim">${e.h < 10 ? e.h.toFixed(1) : Math.round(e.h)} hours.</p>${e.notes.map((n) => `<div class="talk" style="align-items:center;margin-bottom:8px"><img src="art/pup/${n.f}.webp" alt="" style="width:92px;aspect-ratio:1;object-fit:contain;background:rgba(255,250,238,.6)"><p>${txt(n.text)}</p></div>`).join('')}<div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(110px,1fr))">${Object.entries(e.got).filter(([, v]) => v > 0).map(([k, v]) => `<div class="tile">${k === 'art' ? `${ic(ARTS[app.G.focus].icon, 'l')}<div><b>${ARTS[app.G.focus].name}</b><p>training</p></div>` : `${ic(MATS[k].icon, 'l')}<div><b>+${num(v)}</b><p>${MATS[k].name}</p></div>`}</div>`).join('')}${e.bed ? `<div class="tile">${ic(TEAS[e.bed].icon, 'l')}<div><b>+1</b><p>${TEAS[e.bed].name}</p></div></div>` : ''}</div>`, foot: `${app.G.stations.shrine ? '<button class="btn" data-ui="awayburn" data-k="burn">Choose the next incense</button>' : ''}<button class="btn red" data-ui="close" data-k="ok">Good</button>` }));
}
/** The last gesture of a battle has been played: bring the curtain down and go on. */
function curtain() {
    const G = app.G, B = G.B; if (app.ended) return; app.ended = true;
    const wait = (B.phase === 'won' ? 650 : 250) / FAST, kind = B.kind, won = B.phase === 'won', hadVoid = B.units.some((u) => u.ref === 'void2' && u.kneel);
    setTimeout(() => {
        if (app.G !== G || G.B !== B) return;                    // left for the title while it was falling: Continue brings it down again
        act(G, { t: 'curtain' }); app.flush(); app.save();
        if (G.B) { talkOver(); return; }
        app.refresh(); if (hadVoid && won) app.audio.say('void-asked'); if (!won) app.audio.say('lost');
        if (kind === 'prologue') toast(G.flags.kappa === 'freed' ? 'The Kappa bows, and goes back to the river with one cucumber.' : 'Something green and offended swims off down the ditch.');
    }, wait);
}
function talkOver() { if (app.void2) { app.void2 = false; talk(app, FINAL_BEFORE.map((l, i) => i ? l : { ...l, vo: 'void-half' }), null, { last: 'Raise the brush' }); } }

// ------------------------------------------------------------------ title and menus
function title() {
    app.G = null; stage.end(); closeAll(); app.view('title'); app.audio.play('title'); const s = slot.has();
    $('#title').innerHTML = `<div class="plate"><div><h1>Ink Against<span>the Void</span></h1><p class="sub">A paper puppet play in seven lands</p></div><nav class="menu">${s ? '<button class="btn red" data-ui="continue" id="btn-continue">Continue</button>' : ''}<button class="btn ${s ? '' : 'red'}" data-ui="new" id="btn-new">New Game</button><button class="btn" data-ui="cine">Watch the opening</button><div class="mini"><button class="btn" data-ui="how">How to play</button><button class="btn" data-ui="settings">Settings</button>${cloud.available ? '<button class="btn" data-ui="cloud" data-act="cloud">☁️ Cloud</button>' : ''}</div><p class="center" style="margin:0;text-shadow:0 0 8px #f6ecd6,0 0 8px #f6ecd6"><small>v${VERSION}</small></p></nav></div>`;
    $('#title .btn.red').focus({ preventScroll: true });
}
let pickDiff = 'balanced';
function newSheet() { openSheet('new', () => ({ title: 'A new scroll', body: `${slot.has() ? '<p class="el-fire"><b>This replaces the tale you have saved.</b></p>' : ''}<label class="set">What do they call you, when they aren't calling you boy? <input id="heroname" maxlength="14" value="${esc(app.newName || 'Ren')}" style="font:inherit;font-family:var(--brush);width:9em;padding:8px;border:1.5px solid var(--ink);border-radius:6px;background:#fffaf0"></label><h3 style="margin:14px 0 6px">How is it told?</h3><div class="grid" style="grid-template-columns:1fr">${Object.entries(DIFFICULTY).map(([k, d]) => `<button class="tile ${pickDiff === k ? 'on' : ''}" data-ui="diff:${k}" data-k="d-${k}"><div><b class="brush">${d.name}</b><p>${d.desc}</p></div></button>`).join('')}</div>`, foot: '<button class="btn red" data-ui="begin" data-k="begin">Begin</button>' })); }
function begin() {
    const name = ($('#heroname')?.value || 'Ren').trim() || 'Ren'; closeAll();
    app.G = newGame((Date.now() % 1e9) | 0, { name, diff: pickDiff }); app.save();
    if (app.set.skipCine) app.refresh(); else cine.start(() => { app.set.seenCine = true; settings.save(app.set); app.refresh(); });
}
function resume() { const G = slot.load(); if (!G) { toast('That save could not be read.'); return; } app.G = G; G.events = []; const h = Math.min(1000, (Date.now() - (slot.savedAt() || Date.now())) / 3600000); if (h > 0) pass(G, h); closeAll(); app.mode = ''; if (G.B) app.enter([]); app.refresh(); if (h > 1 && !G.B && !G.J && !G.camp) toast(`The incense burned for ${h >= 25 ? 'the full 25 hours' : h.toFixed(1) + ' hours'} while you were away.`); }
function how() {
    openSheet('how', () => ({ title: 'How to play', body: `<h3>The battle</h3><p>Everybody in your party makes one stroke a round, in <b>any order you like</b>. Then the foes do exactly what the paper tags above them say. If the one a blow was meant for has fallen, it goes to whoever stands first.</p><p><b>Flow.</b> Wood feeds Fire, Fire feeds Earth, Earth feeds Metal, Metal feeds Water, Water feeds Wood. Follow the glowing phase on the wheel and your strokes grow stronger. At five you write a Great Character.</p><p><b>Strings.</b> Foes hang from strings. Cut them all and the puppet Collapses: it loses its turn, even a gathered attack, and takes half again the harm for your whole next round. Its tag then shows what it will do when it gets up. You cut with strokes that say so, with the phase that overcomes the foe, and with Flow 3 or more.</p><p><b>Finish it, or let it go.</b> Striking a foe down gives 1 Qi, cuts a string from every other foe and makes the striker Bold. Or: below the pale mark on its HP bar a creature will <b>listen</b>, if you give it what it wants (its plate tells you). Release it for Compassion instead of Resolve, and it may come and live at your home.</p><p><b>Qi</b> pays for strokes and is shared. Plain strikes and bracing give it back. A cup of <b>tea</b> costs no turn.</p><h3>Everything else</h3><p>Karma raises your level; every fifth level is a gate, and your own shadow stands in it. Build at home and the incense clock banks up to 25 hours of work, played or not. Each land has two roads: the near one to its gate, the far one to its lord. After every journey, sit beside two friends at the fire.</p><h3>Keys</h3><p>1 to 9 choose a stroke, the same key or Enter does it, arrows choose the target or the person, E ends the turn, T is tea, A lets them play by themselves, Esc is the menu.</p>` }));
}
function setSheet() { const s = app.set, r = (k, n) => `<label class="set">${n}<input type="range" min="0" max="1" step="0.05" value="${s[k]}" data-set="${k}"></label>`, c = (k, n) => `<label class="set">${n}<input type="checkbox" ${s[k] ? 'checked' : ''} data-set="${k}"></label>`; openSheet('settings', () => ({ cls: 'narrow', title: 'Settings', body: `${r('music', 'Music')}${r('sfx', 'Sounds')}${r('voice', 'Voices')}${c('calm', 'Calm: less movement, no shaking')}${c('big', 'Larger text')}${c('quick', 'One press for strokes with a single target')}${storageAvailable() ? '' : '<p class="el-fire">This browser is blocking storage, so the game cannot be saved.</p>'}<p class="dim"><small>Art, music, effects, voices and the opening film were made with fal. Fonts: Kaushan Script, Alegreya, Ma Shan Zheng (OFL). The creatures belong to the people who first told of them.</small></p>`, foot: '<button class="btn red" data-ui="close">Done</button>' })); }
function menu() { if (topSheet()) return; const b = !!app.G?.B; openSheet('menu', () => ({ cls: 'narrow', title: 'The curtain is down', body: `<div class="grid" style="grid-template-columns:1fr"><button class="btn red" data-ui="close" data-k="resume">Go on</button><button class="btn" data-ui="how">How to play</button><button class="btn" data-ui="settings">Settings</button>${cloud.available ? '<button class="btn" data-ui="cloud" data-act="cloud">☁️ Cloud Save</button>' : ''}<button class="btn" data-ui="quit">Save and leave for the title</button></div>${b ? '<p class="dim"><small>A battle is saved as it stands.</small></p>' : ''}` })); }

// ------------------------------------------------------------------ every press goes through here
const UI = {
    close: () => { app.audio.fx('tap', { vol: 0.4 }); closeSheet(); }, new: newSheet, begin, continue: resume, cine: () => cine.start(title), cineskip: () => cine.finish(), how, settings: setSheet, menu, cloud: () => cloud.open(),
    quit: () => { app.save(); cloud.autosave({ force: true }); title(); }, diff: (k) => { app.newName = $('#heroname')?.value; pickDiff = k; redraw(); },
    talknext: () => sheets.find((s) => s.id === 'talk')?.next(), talkskip: () => sheets.find((s) => s.id === 'talk')?.skip(), shownext: () => { app.audio.fx('scroll', { vol: 0.4 }); show.next?.(); },
    station: (id) => home.station(id), self: (tab) => home.self(tab || undefined), friends: () => home.friends(), beasts: () => home.beasts(), beast: (id) => home.beast(id), pack: () => home.pack(), map: () => home.map(), land: (n) => { home.land = +n; home.echo = 0; redraw(); home.tell(); }, echo: (n) => { home.echo = +n; redraw(); }, tab: (t) => { home.tab = t; const s = topSheet(); draw(s); $('.body', s.veil).scrollTop = 0; }, recall: (id) => home.recall(id),
    endless: () => app.do({ t: 'setout', region: 0 }), propose: (id) => { const c = COMPANIONS[id]; talk(app, [{ who: null, text: `You find ${c.name.split(' ')[0]} at home, doing nothing in particular. You had planned to wait for a better moment. It occurs to you that this is one.` }, { who: id, warm: true, text: '"You have the face you had when you met the Nian," says ' + c.name.split(' ')[0] + '. "What is it?"' }], () => ask(id), { names: { [id]: c.name }, last: 'Ask' }); }, wedyes: (id) => { closeAll(); app.do({ t: 'wed', id }); },
    campmore: () => { camp.choosing = true; camp.page = 0; camp.render(); }, questend: (i) => road.questEnd(+i), rule: (id) => toast(`${ic(RULES[id].icon)} <b>${RULES[id].name}</b>: ${RULES[id].desc}`), unlesson: () => { act(app.G, { t: 'unlesson' }); bui.tip = null; bui.wings(); bui.refresh(); }, tipok: () => { bui.tip = null; bui.wings(); }, awayburn: () => { closeSheet('away', true); home.station('shrine'); },
    newscroll: () => openSheet('newscroll', () => ({ title: 'A new scroll', icon: 'scroll', body: `<p>"Again?" says Grandmother Shou, and pulls the paper down fresh from the roll. "Good. The second time you notice the <em>drawing</em>."</p><p class="dim">The tale begins again. You keep your keepsakes, the scroll of creatures, the marks the Scriptorium knows, and one boon. Foes are ${Math.round(6 * app.G.scroll)}% stronger than the first time. This replaces the tale you are in.</p><div class="grid">${Object.entries(app.G.boons).map(([b, h]) => `<button class="tile" data-ui="newscrollgo:${b}" data-k="nb-${b}"><div><b class="brush">${BOONS[b][h].name}</b><p>${BOONS[b][h].desc}</p></div></button>`).join('')}</div>` })), newscrollgo: (b) => { const N = newScroll(app.G, b); if (N) { closeAll(); app.G = N; app.mode = ''; app.save(); app.refresh(); } },
    camppage: () => { camp.page++; camp.render(); app.audio.fx('scroll', { vol: 0.3 }); }, choice: (i) => road.choice(+i), fate: (h) => road.fate(h), ending: (k) => { closeAll(); app.do({ t: 'end', kind: k }); },
    giveup: () => openSheet('giveup', () => ({ cls: 'narrow', title: 'Turn back?', body: '<p>You keep what you have gathered. The brushmarks fade.</p>', foot: '<button class="btn" data-ui="close">Go on</button><button class="btn red" data-ui="giveupyes">Turn back</button>' })), giveupyes: () => { closeAll(); app.do({ t: 'giveup' }); },
    marks: () => road.marks(), mark: (id) => toast(`<b>${MARKS[id].name}</b>: ${MARKS[id].desc}`), note: (t) => toast(esc(t)),
    card: (id) => bui.pick(id), who: (id) => { bui.who = id; bui.sel = null; bui.refresh(); }, confirm: () => bui.confirm(), endturn: () => { if (bui.ready()) bui.go({ t: 'end' }); }, tea: () => bui.teas(), drink: (a) => { const [id, to] = a.split(':'); closeSheet(); bui.go({ t: 'tea', id, ...(to ? { to } : {}) }); }, flowhelp: () => bui.help(),
    auto: () => { if (!bui.canAuto()) { toast('They will play by themselves on roads you have already walked to the end.'); return; } bui.auto = !bui.auto; bui.refresh(); toast(bui.auto ? 'They play by themselves. Press again to take the rods.' : 'The rods are yours.'); }, speed: () => { app.set.speed = app.set.speed === 1 ? 1.5 : app.set.speed === 1.5 ? 2.5 : 1; stage.speed = app.set.speed * FAST; settings.save(app.set); bui.hand(); },
};
function ask(id) { const c = COMPANIONS[id]; openSheet('ask', () => ({ cls: 'narrow', title: 'Will you marry me?', body: `<div class="talk"><img src="${por(id, true)}" alt=""><p>${c.name} looks at you for a long moment, and then begins to smile.</p></div>`, foot: `<button class="btn quiet" data-ui="close">Not yet</button><button class="btn red" data-ui="wedyes:${id}">Ask</button>` })); }
let downAt = 0;
document.addEventListener('pointerdown', (e) => { app.audio.init(); downAt = e.target.closest('.veil') ? 1 : 0; }, true);
document.addEventListener('keydown', () => app.audio.init(), true);
document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-do], [data-ui], .unit');
    if (!b) { if (e.target.classList?.contains('veil') && !topSheet()?.modal && downAt) closeSheet(); return; }
    if (b.disabled) return; if (e.detail && b.closest('.veil') && !downAt) return;     // a press that began outside a sheet does not act in it
    if (b.classList.contains('unit')) {                    // puppets overlap on a narrow stage: a finger means the one whose middle is nearest
        const mid = (x) => { const r = x.getBoundingClientRect(); return Math.abs(r.left + r.width / 2 - e.clientX); };
        const u = e.detail ? $$('#units .hit, #units .ask').filter((x) => x.classList.contains('hit') === b.classList.contains('hit') || x.classList.contains('hit')).sort((x, y) => mid(x) - mid(y))[0] || b : b; bui.target(u.dataset.uid); return;
    }
    if (b.dataset.do) { app.audio.fx('tap', { vol: 0.5 }); app.noReport = false; app.do(JSON.parse(b.dataset.do)); return; }
    const [k, ...r] = b.dataset.ui.split(':'); UI[k]?.(r.join(':'));
});
document.addEventListener('input', (e) => { const k = e.target.dataset?.set; if (!k) return; app.set[k] = e.target.type === 'checkbox' ? e.target.checked : +e.target.value; settings.save(app.set); looks(); app.audio.setVolumes({ sfx: app.set.sfx, music: app.set.music, voice: app.set.voice }); });
function looks() { document.documentElement.classList.toggle('big', app.set.big); document.documentElement.classList.toggle('calm', app.set.calm); }
document.addEventListener('keydown', (e) => {
    const k = e.key, tag = e.target.tagName, field = tag === 'INPUT' && e.target.type !== 'checkbox'; if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (cine.on) { if (k === 'Escape') cine.finish(); return; }
    if (k === 'Escape') { const t = topSheet(); if (t && !t.modal) closeSheet(); else if (!t && app.G) menu(); return; }
    if (field) return;
    if (!topSheet() && app.mode === 'battle') {
        if (/^[1-9]$/.test(k)) { const c = $$('#hand .card')[+k - 1]; if (c && !c.disabled) bui.pick(c.dataset.ui.slice(5)); return; }
        if (k === 'ArrowRight' || k === 'ArrowDown') { bui.move(1); e.preventDefault(); return; } if (k === 'ArrowLeft' || k === 'ArrowUp') { bui.move(-1); e.preventDefault(); return; }
        if (k === 'Enter' && bui.sel) { bui.confirm(); e.preventDefault(); return; } if (k === 'e' || k === 'E') { UI.endturn(); return; } if (k === 't' || k === 'T') { if (!$('#hand [data-ui="tea"]').disabled) bui.teas(); return; } if (k === 'a' || k === 'A') { UI.auto(); return; }
        return;
    }
    if (k.startsWith('Arrow')) { const root = topSheet()?.veil || $('.view:not([hidden])'), l = $$('button:not(:disabled), input', root).filter((b) => b.offsetParent !== null || b.getClientRects().length), i = l.indexOf(document.activeElement), d = k === 'ArrowDown' || k === 'ArrowRight' ? 1 : -1; if (l.length) { l[(i + d + l.length) % l.length].focus(); e.preventDefault(); } }
});
document.addEventListener('pointerover', (e) => { const u = e.target.closest?.('.unit.hit'); if (u && e.pointerType === 'mouse' && bui.sel && bui.aim !== u.dataset.uid && bui.aim) { bui.aim = u.dataset.uid; bui.layout(); } });

// ------------------------------------------------------------------ frame loop
function size() { const v = window.visualViewport, w = Math.round(v?.width || innerWidth), h = Math.round(v?.height || innerHeight); document.documentElement.style.setProperty('--vw', w + 'px'); document.documentElement.style.setProperty('--vh', h + 'px'); if (app.mode === 'road' && app.G?.J) road.render(); }
addEventListener('resize', size); window.visualViewport?.addEventListener('resize', size);
let last = performance.now(), clock = 0, stroll = 0;
function frame(now) {
    requestAnimationFrame(frame); const dt = Math.min(MAX_FRAME, (now - last) / 1000), real = Math.min(5, (now - last) / 1000); last = now;
    if (app.G) { clock += real; if (clock > 20) { pass(app.G, clock / 3600); clock = 0; if (app.mode === 'home' && !topSheet() && !cine.on) home.render(); } }
    if (app.mode === 'home') { stroll += dt; if (stroll > 5) { stroll = 0; home.stroll(); } }
    if (app.G?.B && app.mode === 'battle') { if (!topSheet() || topSheet().id === 'talk') { stage.update(dt); bui.tick(); } stage.draw(); if (!stage.busy && ['won', 'lost'].includes(app.G.B.phase)) curtain(); }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { app.save(); } });
addEventListener('pagehide', () => app.save());
looks(); size(); for (const p of ['mei', 'kappa', 'hero-boy']) loadPuppet(p);
Promise.all([document.fonts?.load('40px "Kaushan Script"'), document.fonts?.load('40px "Ma Shan Zheng"', '生炎岳断泉')]).catch(() => {});
title(); requestAnimationFrame(frame);

if (DEBUG) Object.assign(app, { closeAll, slot, sheets, newGame, lifeMove, battleMove, start(seed = 1, o = {}) { closeAll(); app.G = newGame(seed, o); app.G.flags.prologue = true; app.G.flags.tut1 = true; app.mode = ''; app.refresh(); return app.G; }, go: () => app.refresh(), MATS, STATIONS, CHARMS, TEAS, MEALS, SKILLS, FOES, goalDone, num, title });
