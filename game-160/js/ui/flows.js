// What happens when you talk to someone or use something: conversations with friends and Master Orrin,
// gifts, trades, the shop, the door to bed, the rank letters. Async flows over the Talk box and the panels.
import { FRIENDS } from '../sim/data/friends.js';
import { ITEMS } from '../sim/data/items.js';
import { RANKS, PROLOGUE, GREAT_WORKING, EPILOGUE, HINTS } from '../sim/data/story.js';
import { TIME } from '../config.js';
import { trialStatus, parseKey, hearts, pendingScene } from '../sim/game.js';
import { heartsHtml } from './panels.js';
import { icon, esc } from './icons.js';

const $ = (id) => document.getElementById(id);
const first = (id) => FRIENDS[id].name.split(' ')[0];

export class Flows {
    constructor(ctx) {
        this.ctx = ctx;   // { G(), act, ui, talk, panels, audio }
        this.busy = false;
    }
    get G() { return this.ctx.G(); }
    async run(fn) {
        if (this.busy) return;
        this.busy = true;
        try { await fn(); } catch (err) { console.error(err); }
        this.ctx.talk.close();
        this.busy = false;
    }
    say(who, lines, choices, extra = {}) {
        const nm = who === 'orrin' ? 'Master Orrin' : who === 'puck' ? 'Puck' : FRIENDS[who] ? FRIENDS[who].name : '';
        return this.ctx.talk.say({ who, name: nm, lines, choices, hearts: FRIENDS[who] ? heartsHtml(this.G, who) : '', ...extra });
    }
    /** Open a panel over the conversation and wait until it closes (or something is picked). */
    panel(kind, opts = {}) {
        return new Promise((res) => {
            this.ctx.ui.closeScreen('talk');
            this.ctx.panels.open(kind, { ...opts, pick: opts.pick ? (k) => res(k) : null, onClose: () => res(null) });
        });
    }
    letter(title, html) {
        return new Promise((res) => {
            $('letter-title').textContent = title;
            $('letter-body').innerHTML = html;
            this.ctx.ui.openScreen('letter');
            this.ctx.ui.onClose.letter = () => res();
        });
    }

    // ------------------------------------------------------------------ friends
    npc(id) {
        return this.run(async () => {
            const { act } = this.ctx;
            const F = FRIENDS[id];
            let r = act({ t: 'talk', npc: id });
            if (!r?.ok) return;
            if (r.scene !== undefined && r.scene !== null) { if (!(await this.scene(id, r))) return; }
            else if ((await this.say(id, r.lines, null, { voice: r.first ? 'hello' : 'hi' })) === -2) return;
            for (;;) {
                const G = this.G, f = G.friends[id];
                const hasLocket = Object.keys(G.bag).some((k) => parseKey(k).id === 'locket');
                const menu = [
                    { text: f.gifted === G.day && !(hasLocket && F.romance) ? 'Give a gift (tomorrow!)' : 'Give a gift', key: 'gift', disabled: f.gifted === G.day && !(hasLocket && F.romance) },
                    { text: 'Trade', key: 'trade' },
                ];
                if (id === 'grubnik') menu.push({ text: "Browse Grubnik's Wonder Wagon", key: 'shop' });
                menu.push({ text: 'Goodbye', key: 'bye', primary: true });
                const k = await this.say(id, [`What is it, ${G.partner === id ? 'my love' : 'friend'}?`], menu);
                if (k < 0 || menu[k].key === 'bye') {
                    if (k >= 0) await this.say(id, [F.bye || (hearts(G, id) >= 4 ? 'Come back soon.' : 'Goodbye.')]);
                    return;
                }
                const choice = menu[k].key;
                if (choice === 'gift') {
                    const key = await this.panel('satchel', { pick: true, prompt: `What will you give ${first(id)}? (One gift a day.)`, pickLabel: 'Give' });
                    if (!key) continue;
                    const g = act({ t: 'gift', npc: id, key });
                    if (!g.ok) { await this.say(id, [g.msg || 'Hmm?']); continue; }
                    if (g.taste) this.ctx.audio.voice(id, g.taste === 'love' ? 'love' : g.taste === 'dislike' ? 'dislike' : 'like');
                    await this.say(id, [g.reaction || 'Thank you.']);
                    if (g.scene === 'locket') {
                        r = act({ t: 'talk', npc: id });
                        if (r.scene === 'locket' && !(await this.scene(id, r))) return;
                    }
                } else if (choice === 'trade') await this.panel('trade', { npc: id });
                else if (choice === 'shop') await this.panel('shop', {});
            }
        });
    }
    /** A heart scene: lines, maybe a choice, the reply, maybe an heirloom. False when closed early. */
    async scene(id, r) {
        const choices = r.choice ? r.choice.options.map((o) => ({ text: o.text })) : null;
        const lines = r.choice ? [...r.lines, r.choice.prompt ? `*${r.choice.prompt}` : ''].filter(Boolean) : r.lines;
        const k = await this.say(id, lines, choices, { voice: 'scene' });
        if (k === -2) return false;
        const s = this.ctx.act({ t: 'scene', npc: id, scene: r.scene, choice: Math.max(0, k) });
        if (s.reply) await this.say(id, [s.reply]);
        if (s.gift) await this.say(id, [`*${first(id)} gave you the ${ITEMS[s.gift].name}. It is warm in your hands.`]);
        return true;
    }

    // ------------------------------------------------------------------ Master Orrin
    master() {
        return this.run(async () => {
            const { act } = this.ctx;
            let G = this.G;
            if (!G.flags.prologue) {
                if ((await this.say('orrin', PROLOGUE, null, { voice: 'hello' })) === -2) return;
                act({ t: 'flag', flag: 'prologue' });
            }
            if (G.rank >= 3 && !G.flags.greatWorking) {
                if ((await this.say('orrin', GREAT_WORKING, null, { voice: 'scene' })) === -2) return;
                act({ t: 'flag', flag: 'greatWorking' });
            }
            const hour = G.clock / 60;
            const hello = hour < 11 ? 'Good morning, apprentice!' : hour < 17 ? 'Ah, apprentice. Back already?' : hour < 22 ? 'A fine evening. Supper is lentils again, I\'m afraid.' : 'Still up? The stars are pretty, but so is a pillow.';
            let firstLine = [hello];
            for (;;) {
                G = this.G;
                const st = trialStatus(G);
                const menu = [];
                if (st) menu.push({ text: st.ready ? `I'm ready to be an ${st.rank.name}!` : `About the ${st.rank.name} trial…`, key: 'trial', primary: st.ready });
                menu.push({ text: 'Any advice, Master?', key: 'advice' }, { text: 'Goodbye', key: 'bye' });
                const k = await this.say('orrin', firstLine, menu, { voice: firstLine === null ? null : 'hi' });
                firstLine = ['Anything else?'];
                if (k < 0 || menu[k].key === 'bye') return;
                if (menu[k].key === 'advice') {
                    const h = HINTS.find((x) => { try { return x.when(G); } catch { return false; } });
                    const extra = G.weather === 'rain' ? 'Rain brings the snails out by the river, and Nerissa comes ashore all day.' : G.day % 8 === 4 ? 'Full moon tonight. Everything moonish shows itself, and shows itself well.' : 'Mind the tides: the tidepools open late morning and again near midnight.';
                    await this.say('orrin', [(h?.text || 'Walk, look, listen.').replace(/^Hoo!? ?/, ''), extra]);
                } else if (menu[k].key === 'trial') {
                    if (!st.ready) {
                        await this.say('orrin', [st.rank.trialText, ...st.goals.filter((g) => !g.done).map((g) => `Still to do: ${g.text}.`)]);
                        continue;
                    }
                    const c = act({ t: 'claim' });
                    if (!c.ok) { await this.say('orrin', [c.msg]); continue; }
                    this.ctx.ui.closeScreen('talk');
                    const R = RANKS[c.rank];
                    const learned = c.learned.length ? `<p><b>New recipes:</b> ${c.learned.map((id) => `${icon(id, 'xs')} ${esc(ITEMS[id].name)}`).join(', ')}</p>` : '';
                    await this.letter(R.title, `<p>${esc(c.letter)}</p>${learned}<p class="small"><b>Opens:</b> ${esc(R.opens)}</p>`);
                    if (c.rank === 4) { await this.say('orrin', EPILOGUE, null, { voice: 'scene' }); return; }
                }
            }
        });
    }

    // ------------------------------------------------------------------ the tower door and bed
    door(onSleep) {
        return this.run(async () => {
            const G = this.G;
            if (G.clock < TIME.bedAfter) {
                await this.say('puck', [`Hoo! Bed already? It's only ${Math.floor(G.clock / 60) % 12 || 12} o'clock. Come back after five.`]);
                return;
            }
            const k = await this.say('puck', ['Hoo… the stairs, the blankets, the soft pillow… Bedtime?'], [{ text: 'Go to bed', primary: true }, { text: 'Not yet' }]);
            if (k === 0) { this.ctx.talk.close(); await onSleep(); }
        });
    }
    /** A friend's message, a hint, any one-off line from someone. */
    line(who, text) { return this.run(() => this.say(who, [text])); }
    story(who, lines) { return this.run(() => this.say(who, lines, null, { voice: 'scene' })); }
}
export { pendingScene, TIME };
