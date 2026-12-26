# Ink Against the Void

**Genre:** cultivation RPG, turn-based, idle · **Engine:** Canvas 2D and DOM, sim/view layout, no libraries · **Status:** v1.0.3

## Concept

The world is a painted scroll. The Void is the paper under it, which was never asked and which hurts. You are twenty, up to your knees in rice, and everybody still calls you boy. Grandmother Shou gives you her brush. You walk through seven lands, fight creatures from the world's folklore in a paper puppet theatre or set them free, cultivate karma through eight realms, build a home, and hear your friends' stories by the fire. You end as a godlike warrior, a godlike healer, or something in between, and may ask one of them to marry you.

## Core loop

**Battle** (3 to 8 rounds) → **brushmark** (one of three, for this road) → next stop of the **road** (5 to 7 stops) → **campfire** (two friends) → **home** (build, cultivate, choose) → set out. The incense clock banks up to 25 hours of the home's work, played or not.

## Rules

- **Turns:** each of the party makes one stroke a round in any order. Then the foes do what their paper tags say. A test checks foes against tags.
- **Flow:** Wood feeds Fire feeds Earth feeds Metal feeds Water feeds Wood. Each fed stroke lengthens the Flow (+18% a step). From 3, every hit cuts a string. At 5 you write a **Great Character**, named by the last stroke.
- **Strings:** cut by cutting strokes, by the phase that overcomes the foe (two along the wheel) and by Flow 3+. None left: the puppet **Collapses**, loses its turn (even a gathered attack) and takes half again the harm.
- **Finish it or let it go:** a killing blow gives 1 Qi, cuts a string from the others and makes the striker Bold; it pays Resolve and materials. A nearly spent creature **listens** if it has what it wants (a condition from its own story); Release pays Compassion and it may come to live with you.
- **Qi** is shared: 3 a round, hold 8. Plain strikes and bracing give 1.
- **Roads:** every land has a near road to its gate and a far road to its lord. Far roads have a rule of their own (Spring Tide takes everyone's Shields). Echoes replay a finished far road, each with one more rule.
- **Brushmarks:** 41, most of which change a rule. Seven need marks from two families.
- **Cultivation:** 40 levels in 8 realms. At each gate you fight your own Heart-Shadow and keep one of two insights. Six Arts grow by doing. Two paths, Blade and Lotus, are bought with Resolve and Compassion.
- **Home:** Shrine, Garden, Forge, Mill, Scriptorium, Wood Shop, Training Yard, Spirit Grove. Ten levels, power-ups at 3 and 6, one small decision each per journey (which incense, which beds, which edge to whet, which mark to copy, who walks with you).
- **Friends:** Mei, Oyelaran, Killa, Sunniva, Idris, Shiori. Five chapters each, an errand with a keepsake after three, a Duet at bond 4, a wedding after the ending.
- **After the ending:** echoes, the Endless Scroll with permanent seals, and a new scroll that keeps one boon and your keepsakes.

## Controls

| Action | Keys | Mouse and touch |
|---|---|---|
| Choose a stroke, do it | 1 to 9, Enter (or the same key) | Tap the card, tap the target |
| Change target or person | Arrows | Tap |
| End turn / tea / let them play / menu | E / T / A / Esc | Buttons |

## Modules

| Path | What it does |
|---|---|
| `js/config.js`, `js/sim/data/*.js` | Every number and every line of writing |
| `js/sim/battle.js` | The battle, one door: `battleAct` |
| `js/sim/journey.js`, `home.js`, `stats.js`, `game.js` | Roads and campfire; home and the clock; the bag of modifiers; `act(G, cmd)` |
| `js/sim/bot.js` | Plays a battle or a whole life through the same commands |
| `js/view/puppet.js`, `rig.js` | One puppet, in up to nine jointed pieces |
| `js/view/props.js` | The signature of each stroke, made of cut-outs, rods and thread |
| `js/view/stage.js` | The theatre; plays the battle's events one gesture at a time |
| `js/ui/*.js`, `js/main.js` | Screens as strings of HTML; one listener answers `data-do` and `data-ui` |
| `js/ui/show.js` | The opening film, the endings, the wedding |

## Testing

See [dev/README.md](dev/README.md).

## Changelog

- **1.0.3**: on a phone held sideways the road's foot keeps everybody's HP readable, with the marks behind one button. The Endless Scroll's mark choice has its own words, the shop uses the full width on phones, a road with few rules says what they do, and a sheet with more below shows it.
- **1.0.2**: a pass for soft locks, screens and guides. An auction nobody could afford and the Endless Scroll with every mark held no longer stop the game. The road's name, rules and marks have their own rows, so no stop is ever covered. Endings and weddings survive a reload. A land is read aloud on the map, where its words are. Shou's lesson comes back after leaving for the title. Several texts corrected.
- **1.0.1**: at home, creatures walk in front of the buildings and stop on open ground, and signs are never covered. A voice starts with its own line and stops when the page is turned; three campfire recordings moved to the page they belong to. A Great Character's name no longer sinks behind the footlights.
- **1.0.0**: first release.
