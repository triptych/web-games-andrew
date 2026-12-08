// The text adventure: a small verb-noun parser over the words the player has spelled. Pure.
//
// perform(G, words) runs one command. Every line of story goes through say() into G.log and a
// 'line' event; sounds and pictures answer the other events ('sfx', 'room', 'golden', 'win').

import { ROOMS, ITEMS, READ, ANSWERS, VERB_OF, DIR_WORDS, DIR_NAME, FILLER, roomImg } from './data/world.js';
import { LOG_MAX } from '../config.js';
import { hashStr } from '../rng.js';

export function line(G, s, k = 'narr') {
    G.log.push({ k, s });
    if (G.log.length > LOG_MAX) G.log.splice(0, G.log.length - LOG_MAX);
    G.events.push({ type: 'line', k, s });
}
const sfx = (G, name) => G.events.push({ type: 'sfx', name });
/** game.js fills this in: the hint text for HINT typed as a command. */
export const hooks = { hint: null };

// ------------------------------------------------------------------ movement rules (shared with the planner)
export function canGo(G, from, dir) {
    const to = ROOMS[from].exits[dir];
    if (!to) return { ok: false, why: 'none' };
    if (to === 'basement' && !(G.flags.lit && G.loc.lantern === 'inv')) return { ok: false, to, why: 'dark' };
    if (to === 'clock' && from === 'hall' && !G.flags.doorOpen) return { ok: false, to, why: 'locked' };
    return { ok: true, to };
}

export function describe(G, full = true) {
    const R = ROOMS[G.room];
    line(G, R.name, 'room');
    const lines = R.desc(G).filter(Boolean);
    for (const s of full ? lines : lines.slice(1)) line(G, s);
    const loose = Object.keys(ITEMS).filter((id) => G.loc[id] === G.room && ITEMS[id].take && !mentioned(G, id));
    if (loose.length) line(G, `Also here: ${loose.map((id) => ITEMS[id].name).join(', ')}.`);
}
// things whose starting room's description already mentions them
function mentioned(G, id) { return ITEMS[id].at === G.room || (id === 'key' && G.room === 'gallery'); }

function enter(G, to) {
    const first = !G.visited[to];
    G.room = to;
    G.visited[to] = 1;
    G.events.push({ type: 'room', room: to, img: roomImg(G, to) });
    sfx(G, 'steps');
    describe(G, first);
}

// ------------------------------------------------------------------ scope and noun resolution
const inScope = (G, id) => G.loc[id] === 'inv' || G.loc[id] === G.room;
function resolve(G, word) {
    const hits = Object.keys(ITEMS).filter((id) => inScope(G, id) && ITEMS[id].words.includes(word));
    if (!hits.length) return null;
    return hits.find((id) => G.loc[id] === G.room) || hits[0];
}
/** The one thing here a verb can sensibly mean: room things first, then what you carry. */
function auto(G, test) {
    const room = Object.keys(ITEMS).filter((id) => G.loc[id] === G.room && test(id));
    if (room.length === 1) return room[0];
    if (room.length > 1) return 'many';
    const inv = Object.keys(ITEMS).filter((id) => G.loc[id] === 'inv' && test(id));
    if (inv.length === 1) return inv[0];
    return inv.length ? 'many' : null;
}
const descOf = (G, id) => { const d = ITEMS[id].desc; return typeof d === 'function' ? d(G) : d; };

function gainGold(G, letter, why) {
    G.events.push({ type: 'golden', letter });
    G.goldFound.push(letter);
    G.rack.push({ id: G.nextId++, l: letter, g: 1 });
    sfx(G, 'golden');
    line(G, `${why ? why + ' ' : ''}A golden tile marked ${letter}! It drops into your rack. (${G.goldFound.length} of 4 golden tiles)`, 'gold');
}

// ------------------------------------------------------------------ the command
/** words: lowercase strings, every one already in the player's lexicon. */
export function perform(G, rawWords) {
    if (G.flags.won) { line(G, 'You are free. The morning is waiting.', 'sys'); return; }
    G.moves++;
    const ws = rawWords.map((w) => w.toLowerCase());
    line(G, '> ' + ws.join(' ').toUpperCase(), 'cmd');
    const head = ws[0];
    const rest = ws.slice(1).filter((w) => !FILLER.has(w));

    // a bare direction, or GO/CLIMB + direction
    if (DIR_WORDS[head] && !VERB_OF[head]) return go(G, DIR_WORDS[head]);
    const verb = VERB_OF[head];
    if (!verb) {
        const id = resolve(G, head);
        if (id) { line(G, `What about ${ITEMS[id].name}? Put a doing-word in front of it: LOOK, TAKE, OPEN...`); return; }
        return flavour(G, head);
    }
    const nounWord = rest.find((w) => resolve(G, w)) || null;
    const noun = nounWord ? resolve(G, nounWord) : null;
    const unknownNoun = rest.find((w) => !resolve(G, w) && !DIR_WORDS[w]);
    const H = HANDLERS[verb];
    if (verb === 'say') return H(G, rest);
    if (verb === 'go' || verb === 'climb') return H(G, rest, noun);
    if (!noun && unknownNoun && verb !== 'hint') {
        line(G, `You don't see any ${unknownNoun.toUpperCase()} here.`);
        return;
    }
    return H(G, noun, rest);
}

function go(G, dir) {
    const r = canGo(G, G.room, dir);
    if (r.ok) return enter(G, r.to);
    if (r.why === 'dark') {
        if (G.loc.lantern === 'inv' && !G.flags.lit) line(G, 'You hold up the cold lantern. It doesn\'t help. The stair drops into pitch black.');
        else line(G, 'The stair drops into pitch black. Without a light you would break your neck.');
    } else if (r.why === 'locked') line(G, 'The oak door is locked. There\'s a brass keyhole.');
    else line(G, `You can't go ${DIR_NAME[dir]} from here.`);
    sfx(G, 'bump');
}

const HANDLERS = {
    look(G, id) {
        if (G.room === 'rotunda') G.flags.looked = 1;
        if (!id) return describe(G, true);
        if (id === 'telescope') return HANDLERS.gaze(G, id);
        line(G, descOf(G, id));
        if (ITEMS[id].read) line(G, 'There\'s writing on it. You could READ it.');
    },
    read(G, id) {
        if (!id) id = auto(G, (x) => ITEMS[x].read);
        if (id === 'many') return line(G, 'Read what? There\'s more than one thing with writing on it here.');
        if (!id) return line(G, 'There\'s nothing to read here.');
        if (!READ[id]) return line(G, `There's no writing on ${ITEMS[id].name}.`);
        sfx(G, 'page');
        const t = typeof READ[id] === 'function' ? READ[id](G) : READ[id];
        for (const s of t) line(G, s, 'read');
        if (id === 'brochure') G.flags.map = 1;
        if (id === 'logbook') G.flags.log = 1;
        if (id === 'wall') G.flags.riddle = 1;
    },
    take(G, id) {
        const can = (x) => ITEMS[x].take && G.loc[x] === G.room;
        if (id) {
            if (G.loc[id] === 'inv') return line(G, `You already have ${ITEMS[id].name}.`);
            if (!ITEMS[id].take) return line(G, id === 'cat' ? 'Inkwell declines to be carried.' : `You can't carry ${ITEMS[id].name}.`);
            G.loc[id] = 'inv';
            sfx(G, 'take');
            return line(G, `You take ${ITEMS[id].name}.`);
        }
        const all = Object.keys(ITEMS).filter(can);
        if (!all.length) return line(G, 'There\'s nothing here you can carry.');
        for (const x of all) G.loc[x] = 'inv';
        sfx(G, 'take');
        line(G, `You take ${all.map((x) => ITEMS[x].name).join(', ')}.`);
    },
    drop(G, id) {
        if (!id || G.loc[id] !== 'inv') return line(G, 'Drop what? You aren\'t holding that.');
        G.loc[id] = G.room;
        line(G, `You put down ${ITEMS[id].name}.`);
    },
    light(G, id) {
        if (id && id !== 'lantern' && id !== 'matches') return line(G, `You can't set fire to ${ITEMS[id].name}, and you shouldn't.`);
        if (!inScope(G, 'lantern')) return line(G, 'You have nothing to light.');
        if (G.flags.lit) return line(G, 'The lantern is already burning.');
        if (!inScope(G, 'matches')) return line(G, 'You have nothing to light the lantern with.');
        G.flags.lit = 1;
        sfx(G, 'match');
        G.events.push({ type: 'lit' });
        line(G, 'You strike a match. It flares; the wick catches. Warm light. You feel braver at once.');
        if (G.loc.lantern !== 'inv') { G.loc.lantern = 'inv'; line(G, 'You pick the lantern up.'); }
    },
    feed(G, id) {
        if (G.room !== 'gallery' && id !== 'cat') return line(G, 'There\'s nobody here to feed.');
        if (id && id !== 'cat' && id !== 'sardines') return line(G, `${ITEMS[id].name[0].toUpperCase() + ITEMS[id].name.slice(1)} isn't hungry.`);
        if (G.flags.fed) return line(G, 'Inkwell has eaten. She looks at you as if you are the one who needs feeding.');
        if (G.loc.sardines !== 'inv') return line(G, 'Inkwell opens one eye, sees your empty hands, and closes it. You\'ll need something tastier than your company.');
        G.flags.fed = 1;
        G.loc.sardines = null;
        sfx(G, 'meow');
        G.events.push({ type: 'room', room: G.room, img: roomImg(G, G.room) });
        line(G, 'You pull the ring on the tin. Inkwell is awake before the lid is off. She eats every sardine, purrs like a small engine, and hops off the case onto a picture rail.');
        gainGold(G, 'A', 'As she jumps, the gold charm on her collar comes loose and rolls to your feet.');
    },
    open(G, id) {
        if (!id) id = auto(G, (x) => ITEMS[x].open);
        if (id === 'many') return line(G, 'Open what?');
        if (!id) return line(G, 'There\'s nothing here to open.');
        if (id === 'case') {
            if (G.flags.caseOpen) return line(G, 'It\'s already open.');
            if (!G.flags.fed) return line(G, 'Inkwell is asleep on the lid. You lift a corner of it. She grows heavier. Somehow. She\'s not moving for nothing.');
            G.flags.caseOpen = 1;
            G.loc.key = 'gallery';
            sfx(G, 'case');
            G.events.push({ type: 'room', room: G.room, img: roomImg(G, G.room) });
            return line(G, 'You lift the glass lid. The brass key lies on the velvet.');
        }
        if (id === 'oakdoor') {
            if (G.flags.doorOpen) return line(G, 'It\'s already open.');
            if (G.loc.key !== 'inv') return line(G, 'Locked. The keyhole is brass, and clock-shaped.');
            G.flags.doorOpen = 1;
            sfx(G, 'door');
            return line(G, 'The brass key turns with a solid clunk. The oak door creaks open on the Clock Tower.');
        }
        if (id === 'doors') { line(G, descOf(G, 'doors')); return line(G, 'There\'s no keyhole. Perhaps you have to *say* the word.'); }
        if (id === 'sarcophagus') return line(G, 'You heave the lid aside an inch. Empty, except for words scratched inside: "THE ANSWER IS IN YOUR HAND."');
        if (id === 'register') return line(G, 'Ding! The drawer slides out: a button, some lint, and a museum token. No help.');
        if (id === 'sardines') return line(G, 'Better not. The cat will want it fresh.');
        line(G, `${ITEMS[id].name[0].toUpperCase() + ITEMS[id].name.slice(1)} doesn't open.`);
    },
    close(G) { line(G, 'You\'d rather things were open, tonight.'); },
    wind(G, id) {
        if (id === 'key' && G.room === 'hall') return HANDLERS.open(G, 'oakdoor');
        if (G.room !== 'clock') return line(G, id === 'crank' ? 'There\'s nothing here for the crank to fit.' : 'There\'s nothing here to wind.');
        if (G.flags.wound) return line(G, 'The clock is already ticking.');
        if (G.loc.crank !== 'inv') return line(G, 'You grip a gear and heave. Nothing. You need a crank for that square socket.');
        G.flags.wound = 1;
        sfx(G, 'clock');
        line(G, 'You fit the crank into the socket and wind, and wind. The gears shudder, catch, and turn. The pendulum swings. BONG: the clock strikes, and a little brass door pops open in the mechanism.');
        gainGold(G, 'W', 'Inside it, on a tiny cushion:');
    },
    pull(G, id) {
        if (G.room !== 'observatory' || (id && id !== 'lever')) return line(G, 'You pull. Nothing happens, firmly.');
        if (G.flags.dome) return line(G, 'The lever is already down.');
        G.flags.dome = 1;
        sfx(G, 'dome');
        G.events.push({ type: 'room', room: G.room, img: roomImg(G, G.room) });
        line(G, 'You haul the lever down. Somewhere a chain rattles, and the copper dome rumbles open on a sky full of stars.');
    },
    push(G, id) {
        if (G.room === 'observatory' && (!id || id === 'lever')) return line(G, 'The lever is already as far up as it goes. It looks like it wants pulling.');
        line(G, 'You push. It doesn\'t mind.');
    },
    put(G, id) {
        // the thing you carry that belongs here
        if (!id) id = ['lens', 'key', 'crank', 'sardines'].find((x) => G.loc[x] === 'inv' && fits(G, x)) || null;
        if (!id) return line(G, 'Put what, where?');
        if (id === 'telescope') id = G.loc.lens === 'inv' ? 'lens' : id;
        if (id === 'lens') {
            if (G.room !== 'observatory') return line(G, 'There\'s nothing here for a telescope lens to go into.');
            if (G.flags.lensIn) return line(G, 'The lens is already in.');
            G.flags.lensIn = 1;
            G.loc.lens = null;
            sfx(G, 'lens');
            return line(G, 'You screw the spare lens into the end of the telescope. It fits with a satisfying click.');
        }
        if (id === 'key' && G.room === 'hall') return HANDLERS.open(G, 'oakdoor');
        if (id === 'crank' && G.room === 'clock') return HANDLERS.wind(G, 'clock');
        if (id === 'sardines' && G.room === 'gallery') return HANDLERS.feed(G, 'cat');
        line(G, `${ITEMS[id].name[0].toUpperCase() + ITEMS[id].name.slice(1)} doesn't go anywhere here.`);
    },
    gaze(G, id) {
        if (G.room !== 'observatory') return line(G, id ? `You gaze at ${ITEMS[id].name}. It does not gaze back.` : 'You gaze into the middle distance. It gazes back.');
        if (!G.flags.lensIn) return line(G, 'You put your eye to the telescope: a brass blur. Its big front lens is missing.');
        if (!G.flags.dome) return line(G, 'You put your eye to the telescope and admire, in great detail, the inside of a copper dome.');
        if (G.flags.gazed) return line(G, 'The Curator\'s Crown burns bright: five stars in the shape of a letter N.');
        G.flags.gazed = 1;
        sfx(G, 'golden');
        line(G, 'You find the Curator\'s Crown: five bright stars that zig and zag into a letter N. As you watch, something rolls out of the eyepiece cap into your palm.');
        gainGold(G, 'N', '');
    },
    say(G, rest) {
        if (!rest.length) return line(G, 'Say what? Add the word you want to say: SAY HELLO.');
        const w = rest[0];
        const ans = ANSWERS[G.room];
        if (ans && ans.includes(w)) {
            if (G.room === 'egypt') {
                if (G.flags.panel) return line(G, 'The panel has already opened.');
                G.flags.panel = 1;
                sfx(G, 'stone');
                line(G, `"${w.toUpperCase()}," you say. The carvings seem to listen. With a long grinding sigh, the square stone panel slides back.`);
                return gainGold(G, 'D', 'In the niche behind it, dusted with sand:');
            }
            if (G.room === 'rotunda') {
                if (G.goldFound.length >= 4) return win(G);
                sfx(G, 'bump');
                return line(G, `"DAWN." The wheels spin to D-A-W-N, then jam. Under them are four little golden sockets, and ${4 - G.goldFound.length === 1 ? 'one is' : `${4 - G.goldFound.length} are`} still empty. The museum wants its four golden pieces back first.`);
            }
        }
        if (G.room === 'rotunda') {
            const ww = w.toUpperCase();
            if (ww.length === 4) line(G, `"${ww}." The four brass wheels click round: ${ww.split('').join('-')}. Then stop. The padlock stays shut.`);
            else line(G, `"${ww}." The padlock's four wheels tremble, but it's a four-letter word they want.`);
            return sfx(G, 'bump');
        }
        if (G.room === 'egypt' && !G.flags.panel) { sfx(G, 'bump'); return line(G, `"${w.toUpperCase()}." The carvings stay stubbornly carved.`); }
        if (G.room === 'gallery') return line(G, `"${w.toUpperCase()}," you tell Inkwell. She considers this, and blinks slowly.`);
        line(G, `"${w.toUpperCase()}," you say. The museum swallows the word and says nothing back.`);
    },
    go(G, rest) {
        const d = rest.map((w) => DIR_WORDS[w]).find(Boolean);
        if (d) return go(G, d);
        line(G, 'Go which way? You need a direction word: NORTH, SOUTH, EAST, WEST, UP or DOWN.');
    },
    climb(G, rest, id) {
        const d = rest.map((w) => DIR_WORDS[w]).find(Boolean);
        if (d) return go(G, d);
        if (id === 'skeleton' || id === 'rex') return line(G, 'You get one foot onto the plinth, and the Tyrannosaurus gives you a look.');
        const ex = ROOMS[G.room].exits;
        if (ex.u) return go(G, 'u');
        if (ex.d) return go(G, 'd');
        line(G, 'There\'s nothing here to climb.');
    },
    pet(G, id) {
        if (G.room !== 'gallery' || (id && id !== 'cat')) return line(G, id ? `You pat ${ITEMS[id].name}. Nothing happens, affectionately.` : 'There\'s nothing here to pet.');
        sfx(G, 'meow');
        if (!G.flags.fed) return line(G, 'You stroke Inkwell. She purrs in her sleep and spreads out across the whole lid. Her stomach rumbles.');
        line(G, 'Inkwell leans into your hand and purrs. For a moment you remember something: a warm kitchen, a voice, a cat exactly like this one.');
    },
    wake(G, id) {
        if (G.room === 'gallery' && (!id || id === 'cat') && !G.flags.fed) return line(G, 'Inkwell opens one golden eye, sees no food, and shuts it again.');
        line(G, 'You\'re awake. Mostly.');
    },
    eat(G, id) {
        if (id === 'sardines') return line(G, 'You read the tin again. "For The Discerning Cat." You are not discerning enough.');
        line(G, 'Nothing here is for eating. Your stomach disagrees.');
    },
    hint(G) { if (hooks.hint) hooks.hint(G); },
    wait(G) { line(G, 'You wait. Far off, something ticks, or doesn\'t. The night doesn\'t get any shorter by itself.'); },
    listen(G) {
        const s = {
            clock: G.flags.wound ? 'Tick. Tock. Tick.' : 'Silence where a ticking ought to be.', gallery: G.flags.fed ? 'Contented purring.' : 'Very small snores.',
            basement: 'The boiler ticks as it cools, which it has been doing for years.', observatory: 'Wind over copper.',
        }[G.room];
        line(G, s || 'Wind sighing through the cracked dome. Your own heartbeat.');
    },
    smell(G) { line(G, G.room === 'shop' && G.loc.sardines === 'shop' ? 'Dust, and faintly, sardines.' : 'Dust, old paper and floor polish. Museum smells.'); },
    break(G) { sfx(G, 'bump'); line(G, 'You\'re a visitor, not a vandal. Professor Lexington\'s portrait would never forgive you.'); },
    knock(G, id) { line(G, id === 'doors' ? 'You knock on the great doors. Boom. Boom. Nobody outside at this hour.' : 'Knock knock. Nobody\'s there.'); },
    dance(G) { line(G, 'You do it anyway, alone in the moonlight. The museum doesn\'t judge. Probably.'); },
    inventory(G) {
        const inv = Object.keys(ITEMS).filter((x) => G.loc[x] === 'inv');
        line(G, inv.length ? `You are carrying ${inv.map((x) => ITEMS[x].name).join(', ')}.` : 'Your pockets are empty. Even of words, at first.');
    },
    escape(G) { line(G, G.room === 'rotunda' ? 'Easier said than done: the doors are chained and the padlock wants a word.' : 'The way out is the front doors, in the Rotunda.'); },
    think(G) { line(G, 'You try to remember who you are. The word is just out of reach. Maybe if you get out of here, it will come.'); },
};
function fits(G, id) {
    return (id === 'lens' && G.room === 'observatory') || (id === 'key' && G.room === 'hall') || (id === 'crank' && G.room === 'clock') || (id === 'sardines' && G.room === 'gallery');
}

const FLAVOUR = [
    (w) => `You say ${w} to yourself. It's a good word. Nothing here seems to need it.`,
    (w) => `${w}? The museum has no idea what you mean, and neither, quite, do you.`,
    (w) => `You try to ${w.toLowerCase()}. A portrait somewhere clears its throat.`,
    (w) => `${w}. You hold the word up to the moonlight. Pretty, but it opens nothing here.`,
    (w) => `Your voice echoes: "${w}... ${w.toLowerCase()}..." Then quiet.`,
];
function flavour(G, w) {
    line(G, FLAVOUR[hashStr(w) % FLAVOUR.length](w.toUpperCase()));
}

function win(G) {
    G.flags.won = 1;
    G.over = true;
    sfx(G, 'unlock');
    line(G, '"DAWN."', 'cmd');
    line(G, 'The four brass wheels spin: D. A. W. N. The shackle snaps open, the chain slithers to the floor, and the great doors groan apart. Grey light. Then pink. Then gold.');
    line(G, 'Inkwell trots past you and sits in the doorway, looking back as if to say: well? Behind you, high on the gallery wall, a portrait of an old woman with ink on her fingers is smiling.');
    line(G, 'You step out into the dawn. And at the bottom of the steps, a word you\'d lost comes back to you, the first one you ever learned: your own name.');
    G.events.push({ type: 'win' });
}

/** What kind of word is this, to the adventure? For the word list's grouping. */
export function wordKind(w) {
    w = w.toLowerCase();
    if (DIR_WORDS[w]) return 'dir';
    if (VERB_OF[w]) return 'verb';
    if (Object.values(ITEMS).some((it) => it.words.includes(w))) return 'thing';
    if (ANSWERS.egypt.includes(w) || ANSWERS.rotunda.includes(w)) return 'thing';
    return 'other';
}
