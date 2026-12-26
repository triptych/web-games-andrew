# Dead Still

**Genre:** turn-based tactics, thriller · **Engine:** three.js r165, sim/view layout; models, music and sound are code · **Status:** v1.0.0

## Concept

You are the last of nineteen on the ice hauler *Corrigan*, stung in the spine and unable to move from the infirmary bed. WARD, the infirmary's computer, has wired the ship to your eyelids. Every night something walks toward you, and you stop it with the building. You also rescue Bosun, the ship's cat, who does what you cannot: he has legs. Nine nights until the tug *Patient Margaret* docks.

The tone is quiet, close and dry: a thriller with one warm lamp on. It riffs on Into the Breach (a perfect forecast), Five Nights at Freddy's (you cannot leave) and dollhouse base games (the whole ship in section).

## Core loop

**Turn:** read the dotted line, spend power on rooms, move Bosun, end the turn, watch them move. **Night:** 10 to 12 turns until six, or until nothing is left. **Day:** Finch or WARD talks, you look after Bosun, spend scrap on repairs, and see what is expected tonight.

## Rules

- **Ship:** 23 rooms on four decks ([ship.js](js/sim/data/ship.js)). Doors side to side, hatches and lifts up and down. Three ways into the Infirmary: the Quarantine door, the Med Stores hatch (shut) and a floor grille (shut; small things slip through).
- **Creatures** take the cheapest way, counted in actions: 1 a room, plus the clawing for whatever is shut, plus 4 for a fire. Nothing they do is random, so the forecast is the real turn run on a copy.
- **Power** comes each turn; 2 carries over. The motors hold only two doors shut at once, and opening one is free.
- **Systems** arrive one or two a night: doors, steam (1); turrets, intercom (2); sprinklers (3); arc (4); airlocks (5); the repair bot Six (6); lifts, cryo (7); burn-off, grav plates (8). Numbers and texts are in [rules.js](js/sim/data/rules.js).
- **Pairs:** water + arc = 3 damage and a lost turn; water + cryo = two lost turns and a brittle target; a voice in an airlock + the airlock; a crate or a lift car down a shaft; water in Hydroponics = a snare.
- **The Stowaway learns:** what hurt it most tonight does 1 less tomorrow.
- **Loose at dawn:** what you did not deal with comes back early the next night, and an unhurt Stowaway comes back with 2 more health.
- **Bosun** has two things a turn and nine lives. Trust (0 to 5) opens moving and yowling, crates, lifts, hissing and a nap that heals. Caught, he always gets away and loses a life; at none he stays by your bed. He cannot die.
- **Night 9:** the tug docks only when the Starboard Airlock is empty.
- **Dying** costs nothing but the night. From the second try on the same night you get 1 more power a turn, up to 2.

| Creature | Health | What it changes |
|---|---|---|
| The Stowaway | 6 to 15 | Learns; never believes the same room's intercom twice in a night |
| Skitter | 2 | Three actions, slips through grilles, cannot open a shut door |
| Shade | 4 | Unseen, except in water, fire or frost, or near the cat |
| Drooler | 5 | Knocks out the systems of rooms it stops in |
| Ram | 8 | Through a door in one blow, too heavy to push |
| The Matriarch | 14 | Drops a skitter every third turn |

**The Long Dark** is the endless mode: everything unlocked, a budget of creatures that outgrows the ship.

## Controls

| Action | Keys | Gamepad | Touch and mouse |
|---|---|---|---|
| Pick a room | Arrows | D-pad | Tap or click |
| Do its first to ninth thing | 1 to 9 | A does the first | Tap the button |
| End turn / undo / ask WARD | E / Z / H | Y / LB / X | Buttons |
| Next creature / pause | C / Esc | RB / Start | ❚❚ |
| Look round, zoom | | | Drag, pinch, wheel, ⤢ |

## Modules

| Path | What it does |
|---|---|
| `js/sim/core.js` | Questions about the state (barriers, paths, sight) and the ways to change it |
| `js/sim/turn.js` | The creatures' turn, and `forecast()` |
| `js/sim/game.js` | Commands (`act`, `legal`, undo), nights, days, saves |
| `js/sim/menu.js` | A room's buttons, as data |
| `js/sim/bot.js` | Looks one turn ahead. Used by the tests, the balance table and Ask WARD |
| `js/view/kit.js` | One shader for every room: lamp strip, dark corners, wet, frost, fire, alarm |
| `js/view/ship.js`, `beasts.js`, `fx.js`, `stage.js` | Rooms and hull; creatures, cat and bot; particles; renderer, sky, post |
| `js/view/view.js`, `over.js` | Plays events on a mirror of the state; the lines, health and icons drawn on top |
| `js/ui/`, `js/audio.js`, `js/main.js` | HUD and sheets; Web Audio; wiring |

## Balance notes (what the bot found)

- **Doors alone won every night.** The first version let you shut any number of doors, and even a careless bot never lost a vital. Faster creatures, two held doors, a one-turn intercom and "loose at dawn" fixed that.
- `node game-192/dev/balance.mjs`: a careful bot gets home without dying, a middling one (0.4) takes a wound most nights and dies now and then, and a careless one (0.12) gets stuck.
- The Long Dark: a middling bot lasts about six nights.
- Doing nothing on night 1 kills you, which a test holds to.

## Open

- The balance was tuned by a bot, and the game has only run in headless Chromium. It needs a person, a real graphics card and a real phone.
- The text is English only, and there are no recorded voices.

## Changelog

### v1.0.0 (2026-12-26)
- First release: nine nights, the Long Dark, thirteen systems, six creatures, Bosun, twelve repairs, three levels.
