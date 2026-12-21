# Mad Lab Mash-Up

**Genre:** monster crafting + auto battler (light RPG)
**Engine:** Vanilla JS: Canvas 2D, sim/view layout. Art and sound made in code; ElevenLabs media plugs in through `art/manifest.js` and `audio/manifest.js` when it exists.
**Status:** v1.0.0

---

## Concept

You are **Doctor Mortimer Fizzlebottom**, the maddest (medium-mad) scientist in the valley. In your cosy lab stand three slabs. On each you stitch a monster from parts: a **head**, a **torso**, **arms**, **legs**, **wings** and a **tail**, from eight monster families. Send your squad on expeditions; they fight on their own while you press **ZAP!** at the right moment. Everything they pop may drop a part and always drops goo. Come home, stitch sillier and stronger monsters, pour goo into favourite parts, and push on through six areas to **Count Cuddlefang's Castle**, where every teddy bear in the valley is held hostage.

Your student **Ivy** runs the tutorial and the quest line: she pops up after every milestone with a line, a reward and the next thing to try.

Tone: spooky-funny and light-hearted. Nobody dies, they *pop*. Losing is "Everyone's pooped…", and you keep the parts you harvested. Riffs on: Spore's creature editor, Monster Rancher, Frankenstein's lab, auto battlers (Super Auto Pets), Halloween picture books.

## Core loop

1. **Lab:** pick a slab, stitch parts on, level parts with goo, scrap spares.
2. **Expedition:** pick an open area. Three fights against packs of wild monsters; the third is the area's **champion**. Survivors heal 25% between fights.
3. **Battle:** fully automatic. The player's one input is **ZAP!** (haste for 3 s, 8 s cooldown) and **Run** (retreat, keeping what was harvested).
4. **Harvest:** each popped wild monster pays goo and has a 55% chance (champions 100%) to drop one of its parts at about its level.
5. **Results** → back to the lab with new parts. Quests pay goo on completion.

## Mechanics

### Parts and stats
Each part has a family, a type (slot) and a level (1–10). Type sets the base stats, family scales them, level multiplies them by `1 + (L−1) × 0.18`.

| Type | HP | ATK | DEF | Speed | Crit | Dodge | Role |
|---|---|---|---|---|---|---|---|
| Head | 12 | 2 | 1 | – | 8% | – | brains and bite |
| Torso | 30 | – | 4 | – | – | – | the HP |
| Arms | 6 | 7 | 1 | – | 2% | – | most of the attack |
| Legs | 8 | 1 | 2 | +15% | – | 2% | attack speed |
| Wings | 4 | 1 | – | +12% | – | 6% | speed and dodge |
| Tail | 6 | 3 | 1 | +5% | 3% | 1% | a little of everything |

A monster: HP 10 + parts, ATK 2 + parts, attacks/s `0.7 × (1 + speed bonus)`. Damage `ATK × (1 − DEF/(DEF+40)) × crit ×1.8 × (0.9–1.1)`.
**Battle-ready** needs a head and a torso. The top slab stands in front.

### Families and traits
Two parts of a family on one monster wake its trait (tier 1), four make tier 2, six tier 3.

| Family | Scaling | Trait | Tier 1 / 2 / 3 |
|---|---|---|---|
| Pumpkin | HP ×1.15, DEF ×1.1 | Spicy Seeds: hits set the target smouldering | 2 / 4 / 7 dps for 3 s |
| Slime | HP ×1.3, ATK ×0.8 | Goo Mends: regenerates | 1.5 / 3 / 5% max HP per s |
| Bat | speed ×1.4, HP ×0.85 | Snack Bite: lifesteal | 20 / 35 / 50% |
| Bone | ATK ×1.15, DEF ×1.2 | Pointy Bits: thorns | 20 / 35 / 50% reflected |
| Ghost | speed ×1.2, HP ×0.8 | Boo-Phase: dodge | +12 / 20 / 30% |
| Fuzzbeast | ATK ×1.3, DEF ×0.8 | Grumpy Fluff: rage under 40% HP | +50 / 80 / 120% ATK |
| Squid | even | Inky Splat: slows the target 2 s | 30 / 45 / 60% |
| Mummy | DEF ×1.3, speed ×0.8 | Tangle Wrap: stun 1 s | 12 / 20 / 30% chance |

### Battles
Lanes: up to three per side. A unit attacks the enemy in its own lane, else the weakest. `wildBoost` 0.7 (wild monsters are scrappier than stitched ones), each area's `tough`, champions `champBoost 1.15 × tough²`, the castle's boss `bossBoost 1.9 × tough²`. A fight that runs past 90 s is a retreat.

### Economy
Start: 40 goo and Ivy's starter crate (pumpkin head, slime torso, fuzz arms, bone legs, a spare slime head and pumpkin torso). Level cost `10 + L² × 6`. Scrap pays 6 goo per level. Goo per pop `6 + 3 × level`, ×3 for a champion.

## Content

### Areas (unlock in order by beating the previous champion)

| # | Area | Level | Families | Packs | Champion | Tough |
|---|---|---|---|---|---|---|
| 1 | Pumpkin Patch | 1 | pumpkin, slime | 1·1·1 | Gourdon the Grinning | 0.75 |
| 2 | Whispering Woods | 3 | bat, fuzz | 1·2·1 | Big Shaggy Bob | 1.0 |
| 3 | Gloomy Graveyard | 5 | bone, ghost | 2·2·1 | Count Rattlebones | 1.12 |
| 4 | Soggy Pier | 7 | squid, slime | 2·2·2 | Admiral Inkwell | 1.25 |
| 5 | Crumbling Crypt | 9 | mummy, bone, ghost | 2·3·2 | Pharaoh Wobbletep | 1.35 |
| 6 | Count Cuddlefang's Castle | 12 | bat, ghost, mummy, fuzz | 3·3·1 | Count Cuddlefang (boss) | 1.45 |

The Patch's wildlings are half-stitched (head, torso, maybe arms). After the castle falls the **moon** rises: every area gains 2 levels per castle clear, forever.

### Quests (one active at a time, `js/sim/data.js` QUESTS)
It's Alive! → First Bonk → Mad Science! (3 ZAPs) → Spare Parts (harvest 3) → Upgrade Juice (a level-2 part) → Buddy System (2 ready) → Patch Boss → Fly, My Pretty! (wings) → Matchy-Matchy (a tier-1 trait) → Shaggy Showdown → Full House (3 ready) → Bone Zone → Maximum Goo (a level-5 part) → Ink Spill → Fashion Statement (a tier-2 trait) → Unwrapped → Cuddle Crisis (the castle). Every "beat X" quest only becomes active once X is open; the simtest checks it.

## Story

The Doctor and Ivy want the valley's teddy bears back from Count Cuddlefang. The intro, a line per quest and the ending are in `TALK` (js/sim/data.js). The ending: the Count only wanted someone to hug; Ivy builds him a monster friend; the full moon rises and the game carries on with tougher areas.

## Controls

| Action | Keyboard | Gamepad | Touch / mouse |
|---|---|---|---|
| Pick a slab | 1 2 3 | – | tap a tab or a slab |
| Stitch | – | A on a focused button | tap a slot, a part, Stitch on (or tap the part twice) |
| Expedition | E | A on Expedition! | Expedition! |
| ZAP! | Space / Z / J | X | ⚡ZAP! button |
| Retreat | – | – | 🏃 Run |
| Talk | Space / Enter / Z | – | tap the talk box |
| Pause | P / Esc | Start | ❚❚ |

## Look and sound

- **Painterly in code.** Every part is painted once into an offscreen canvas: a lit gradient, a few hundred brush dabs clipped to the shape, a gloss, a core shadow and an inky rim, then animated with joint rotations (bob, wing flaps, tail wags, lunges, hit flashes). Backdrops (the lab, six areas) are baked per screen size; bubbles, sparks, fog and fireflies draw live. A paper-grain pattern sits over everything. Portraits of the Doctor and Ivy are painted the same way, with four moods.
- **Fonts:** Creepster for headings, Fredoka for everything else (self-hosted in `lib/fonts/`).
- **Sound:** a Web Audio look-ahead sequencer (a celesta waltz in the lab, a square-wave march in battle), synthesized effects for every event, chirpy talk blips (low for the Doctor, high for Ivy).
- **Generated media (planned):** ElevenLabs part sheets, backdrops, portraits, music, effects and voices; see [dev/art/README.md](dev/art/README.md) and [dev/audio/README.md](dev/audio/README.md). The game swaps each in as it is listed in `art/manifest.js` / `audio/manifest.js` and keeps the code versions as the fallback.

## Module overview

| Path | Responsibility |
|---|---|
| `js/main.js` | Boot, modes, the fixed-step battle loop, lab command routing (`send`), input, events, Cloud Save, debug hooks |
| `js/sim/game.js` | Pure rules: parts, stats, traits, `act()` commands, quests, battles (`step()`), harvest, save |
| `js/sim/data.js` | Families, part types, areas, quests, all dialogue |
| `js/sim/bot.js` | Auto-player: plans the squad, levels parts, chooses areas, farms after two losses, ZAPs |
| `js/view/view.js` | Lab and battle rendering, effects answering events |
| `js/view/parts.js` | The part painter (bakes with pivots) and the anchors |
| `js/view/monster.js` | Assembles and animates a monster from bakes |
| `js/view/scenes.js` | The lab and area backdrops |
| `js/view/portraits.js` | The Doctor and Ivy |
| `js/view/paint.js` | Painterly helpers |
| `js/view/art.js` | Generated-art loader (falls back to the painted parts) |
| `js/ui.js` | HUD, lab panel, map, results, talk box, screens |
| `js/input.js`, `js/audio.js`, `js/save.js`, `js/rng.js`, `js/config.js` | Input merge, sound, guarded storage, seeded RNG, tuning |

## Testing

See [dev/README.md](dev/README.md). `simtest.mjs` checks purity, every rule above, that no quest points at a locked area, determinism and save round trips (including a save made mid-battle), and has the bot play the whole game on 6 seeds × 2 skills. `browsertest.mjs` drives the real game on desktop (real keys and clicks), on two touch-only phones (real taps) and with storage blocked. `shot-gallery.mjs` shows every part on a neutral background.

## Balance notes

- First pass: wild monsters were built exactly like the player's, so a starter monster lost the Pumpkin Patch every time. Added `wildBoost` 0.7, half-stitched Patch wildlings, and per-area `tough` (champions `tough²`).
- Now: a starter with ZAP! beats Gourdon about 3 times in 5. The good bot (greedy squad with family synergy, levels the best value-per-goo part, ZAPs on cooldown, farms the previous area after two losses) reaches the ending in 31–52 expeditions (mean ≈ 42); a sloppy bot (no synergy, random levelling, late ZAPs) in 61–173 (≈ 108). The test locks the good bot into 25–160.
- Mummy torsos and arms are the bot's favourite late-game picks (defence stacks well against many small hits). Worth watching with real players.

## Open questions / next steps

- ElevenLabs lab, battle and victory music shipped. Image generation still requires Flows access.
- A human pass on real phones: the bot is not a person, and headless Chrome is not a phone.
- Ideas: name your monsters, a "monster-dex" of families seen, rare shiny parts, a fourth slab unlocked by the moon.

## Changelog

### v1.0.0 (2026-12-19)
- First release: 8 families × 6 part slots painted in code and assembled on 3 slabs, 6 areas of 3-fight auto battles with ZAP! and Run, harvesting, goo levels and scrap, family traits in 3 tiers, 17 quests with Ivy and the Doctor, an ending and endless moon levels, Cloud Save, phone-first layout.
