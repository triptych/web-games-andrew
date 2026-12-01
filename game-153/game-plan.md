# SPIKEFALL

**Genre:** Idle / incremental defence (a "chill but deep" auto-battler with prestige)
**Engine:** Vanilla JS: Canvas 2D, pixel art. Art, music, sound and voice made with ElevenLabs
**Status:** v1.4.0

---

## Concept

You are a nanotech space probe. You spike down into the middle of an alien world and creatures walk in from every
side, in waves, towards you. The probe fights on its own, even while you are away: you shape it. Spend nanites on
its core systems, grow an extensive six-branch skill tree of attacks, build drones, and beat a boss every tenth wave
to **assimilate** it: the boss becomes a defender that fights beside you forever, levels up, has its own little tree
and rises again after a cooldown when it falls. Wave 50 brings the planet's Warden; beat it for a **takeover**, then
launch a baby probe to the next world: rocky Ferrum, jungle Verdance, swampy Mirefen, icy Glacia, high-tech Neon
Prime and finally Aurelith, a world already eaten by a rival nanotech swarm. Past the sixth, the worlds repeat as
tougher sectors, endlessly.

It is meant to be **relaxing but satisfying**: nothing is ever lost (going down costs three waves), the probe earns
while the tab is closed, and an online session is busy with things to tap, buy and watch grow. It riffs on idle
defence games (the "tower in the middle" genre) and incremental games' prestige loops.

## Core loop

- **Seconds:** creatures walk in; the probe, its drones and defenders shoot them; kills pay nanites and experience.
  **Tap or click anywhere**: every tap harvests nanites and zaps the nearest creature, and fast taps build a combo.
  Tap data comets as they cross, fire four abilities.
- **Minutes:** buy core upgrades, spend skill points, build and level drones, deploy and train defenders, start
  research. Waves get tougher; every tenth is a boss.
- **An hour:** reach wave 50, beat the Warden, take the planet, launch. Spend cores on Legacy.
- **Days:** six worlds and then endless sectors; 18 bosses to assimilate; 64 achievements; research that runs for hours.

## Layers (fastest to slowest)

| Layer | Currency | Reset at launch? | What it is |
|---|---|---|---|
| Tap upgrades | nanites | yes | 5 upgrades: Harvest Pulse (tap nanites), Zap Coil (tap damage), Lucky Strike (tap crits), Combo Capacitor, Auto-Tapper |
| Core upgrades | nanites | yes | 8 upgrades: damage, fire rate, integrity, repair, range, crit, Excavator (passive nanites), Learning Core (xp) |
| Skill tree | skill points (1 per probe level, 2 every 5th) | yes (free respec any time) | 41 nodes in 6 branches; 4 unlock abilities |
| Drones | nanites | yes | 4 kinds (Spark, Bulwark, Mender, Harvester), count capped, a level per kind |
| Defenders | (bosses) | **no** | 18 assimilated bosses; level from kills while deployed; a 5-node tree each; deploy slots |
| Research | data | **no** | 8 timed projects (90 s × 1.65^level) that keep running while away |
| Legacy | cores | **no** | 12 permanent upgrades, incl. auto-cast and auto-buy |
| Achievements | milestones | **no** | 64 in 17 families (taps, combos, kills, bosses, takeovers, upgrades bought…), each +2% damage and +2% nanites; their own Awards tab |

## Mechanics (precise enough to test; numbers in `js/config.js` and `js/sim/data/*.js`)

### Tapping (the click mechanic)
- Every tap or click on the field pays `(0.06 × a kill's nanites + 1) × (1 + 25% per Harvest Pulse)`, hit or miss,
  and zaps the nearest creature within 3.2 units of it for `0.35 × probe damage × (1 + 25% per Zap Coil)`.
- Taps within 1.2 s build a **combo**: +3% per tap, up to 20 taps (+5 per Combo Capacitor); it drains once you stop.
- Lucky Strike: a 3% (+2% a level) chance a tap crits for 4×. A 50 ms cooldown caps taps at 20 a second.
- **Auto-Tapper**: 0.5 taps a second per level (max 10) at half value and a quarter damage, aimed at the creature
  nearest the probe; it keeps tapping while you are away. It doesn't count towards tap achievements or the combo.
- Manual taps are not counted in the "recent rate" that offline pay uses, so a burst of tapping is not paid back
  while you are away.
- A pulsing "TAP ANYWHERE TO HARVEST!" ring sits on the probe until the first eight taps.

### The loop: fail, then claw back (v1.3.0)
The probe is meant to fail, and the player to claw back with upgrades. Momentum (a wave that leaves the probe above
90% skips the next normal one) carries it quickly to the wave it can't hold; it breaks, the rewind takes it back three
waves, and the HUD marks that wave as the **wall**. Each failure at the same wall adds **failure analysis** (+8% damage
and integrity, up to six); clearing the wall plays "WALL BROKEN!" and clears it. Only tanks (4 at once), melee units (2)
and mites (1) hold creatures, so the rest reach the probe, and repair runs at 35% under fire.
`dev/pressure.mjs` prints the lowest integrity per wave and where enemy damage goes; `simtest` asserts the first world
scratches an active player (average lowest integrity 45–90%).

### Waves
- Wave *w* has `min(48, 8 + ⌊0.7w⌋)` creatures (half that on a boss wave), arriving over 11 s from a drifting front.
- Creature hp × `1.245^(w−1)`, damage × `1.11^(w−1)`, nanites × `1.13^(w−1)`, all × the planet's multiplier.
- Each planet has four creatures unlocked at waves 1, 3, 6 and 11 (weights), two bosses (every tenth wave,
  alternating) and a Warden (wave 50, and every 50th after).
- A cleared wave pays 0.15 × (1 + planet/2) data and moves on (unless "advance" is off: then it repeats).
- A wave that lasts more than 75 s starts to **rage** (enemy damage ×1.06 a second, compounding), so a stalemate always ends.
- **Going down:** at zero integrity the probe *breaks*: for 3.2 s nothing moves or earns (research keeps running)
  while it smokes under "INTEGRITY LOST", then "⟲ TIME REWIND CIRCUIT ENGAGED" runs the wave counter back, the field
  clears, the wave falls back 3 and integrity refills. Never a game over. Below a third of integrity a red haze and
  a pulsing red frame close in, with a heartbeat; every hit flashes the probe red.

### Damage
- Every hit goes through `hurt()`: boss bonus (Xenobiology), energy and swarm multipliers, Aurelith's adaptation,
  the comet frenzy, then **shields** (energy breaks them twice as fast), then **armour** (a hit loses the armour value
  but keeps at least 20%: big hits matter on Ferrum), then hp.
- Three damage types: kinetic (shots, rail, barrage, orbital, taps, thorns), energy (arcs, tesla, ion, EMP, beams),
  swarm (clouds, grey goo, poison).

### Creature traits
armor · regen · fast · ranged (stops and shoots from range) · split (into two smalls) · shield · flier (melee can't
reach it) · hack (silences a defender for 4 s every 7 s) · heal (mends non-boss neighbours 3%/s) · adapt (planet-wide).

### Planet challenges
| World | Biome | Challenge |
|---|---|---|
| Ferrum | Rocky | Armour everywhere |
| Verdance | Jungle | Fast swarms that regenerate |
| Mirefen | Swamp | Fog: range −20%; slimes split |
| Glacia | Icy | Blizzard: fire rate −20%; ice shields |
| Neon Prime | High-tech | Ranged machines, hackers, riot shields |
| Aurelith | Rival nanotech | The swarm adapts: −25% from the damage type that hurt it most last wave |

### The probe
Fires at the nearest `multishot` targets within range; crits; every 8th shot a **Railgun** pierce (skill); **Spike
Barrage** ring every 12 s; **Arc Lightning** chains; **Nanoswarm** clouds; **Stasis** freezes; **Tesla Field** aura;
**Ion Storm** strikes; **Gravity Well** slows; **Repulsor** pushes back; **Event Horizon** black holes; **Shield
Lattice**, **Thorns**, **Emergency Protocol**. Abilities: Orbital Strike (densest crowd, 25× damage, 30 s),
Overdrive (×2 fire rate, 60 s), EMP Burst (stun all, strip shields, 45 s), Nanite Surge (×3 nanites, 90 s).

### Units
- A unit fights at a share of the probe's damage and integrity, so a first-world defender still matters on the sixth.
- **Drones:** Spark (ranged), Bulwark (tank), Mender (heals the probe and units), Harvester (+6% nanites each).
- **Defenders:** role (tank, melee, ranged, support) sets the share; planet of origin +25% each (+50% a Warden);
  level +15% each (cap 10, +6 per takeover); tree: Might, Guard, Haste, Signature, Ascension (signatures twice).
- 13 signature moves: slam, cleave, pounce, heal, roar (pull + guard), poison, volley, freeze, beam, mortar, hack,
  summon (gold mites), swarm.
- A fallen unit waits 25 s (defenders) or 12 s (drones), shortened by Fast Fabrication.

### Idle
- Rates (nanites, xp, data per second) are an average of the last few windows of play.
- **Offline:** time away (capped at 2 h + 1 h per Cryo Sleep level) pays rates × efficiency (50%, +8% per
  Compression level, +10% per Dream Engine) plus the Excavator's full rate; research advances at full speed; fallen
  units rise. A "While you were away" sheet shows it. A hidden tab is paid the same way when it comes back.
- **Comets** cross every 70–140 s, drawn above everything with a DATA label; a tap within 2.2 units catches one for data, a burst of nanites or a 20 s frenzy (×2 damage).

### Launch (prestige)
Cores = ⌊(4 + 2·planet + 0.4 per wave past 50) × (1 + 12% per Seed Engineering)⌋. A new seed starts at wave 1
(+5 per Orbital Insertion) with the next world's toughness raised by power 0.4 into its damage and 0.5 into its
integrity ("each conquered world makes the next seed stronger"); the rest comes from Legacy, research, defenders
and protocols.

## State, commands, events

- **State** `G`: plain data with ids, never references (defenders by boss id, units by key). The RNG state is saved.
- **Commands** (`act(G, cmd)`): `tap`, `buy`, `skill`, `respec`, `drone`, `droneLvl`, `deploy`, `deftree`,
  `research`, `legacy`, `cast`, `toggle`, `launch`. A `tap` emits `click` (always) and `tap` (when it hit a creature). The UI, the bot and the tests all use them.
- **Events:** `shot rail arc ushot eshot beam swing bite kill tap freeze shatter barrage tesla ion repulse horizon boom
  cast sig heal udie urise hack down emergency assimilate takeover launch level deflevel wave boss bossdown clear
  adapt comet cometspawn cometgone research study protocol buy skill recruit deploy deftree legacy respec away`.

## Content

6 worlds × (4 creatures + 2 bosses + a Warden) = 24 creatures and 18 bosses, every one a pixel-art sprite with its
own description in [js/sim/data/planets.js](js/sim/data/planets.js) (the prompts were written from it).

## Controls

| Action | Keyboard | Mouse / touch |
|---|---|---|
| Harvest nanites, zap the nearest creature, build a combo | — | tap or click anywhere on the field |
| Catch a comet | — | tap it |
| Abilities | 1 2 3 4 | the four buttons under the arena |
| Panel tabs | Q W E R T Y U | the tabs (Core, Skills, Units, Lab, Legacy, Awards, World) |
| Pause | P / Esc | ❚❚ |

## Look and sound

- Pixel art from ElevenLabs (Nano Banana 2.1): three 4×4 sprite sheets brought back to their own pixel grid, six
  planet backdrops, two icon sheets and a title picture ([dev/art/README.md](dev/art/README.md)). Animation is in
  code: walkers waddle and hop, fliers float, everything squashes in on spawn, flashes white when hit and bursts into
  its own colours; defenders wear a teal ring and a level tag; the fallen show as holograms with a respawn ring.
- Music: eight 60 s chiptune / lo-fi loops (title, one per world, boss); 20 effects; 15 lines for the probe's calm
  onboard AI, captioned ([dev/audio/README.md](dev/audio/README.md)). A Web Audio synth stands in for anything that
  fails to load.

## Module overview

| Path | Responsibility |
|---|---|
| `js/main.js` | Boot, modes, the fixed-step loop, input routing, saving, time away, debug hooks (`window.__sf`) |
| `js/sim/game.js` | `newGame`, `step`, `act`, waves, bosses, takeover and launch, comets, research, protocols, `offline`, save |
| `js/sim/combat.js` | `hurt`, kills, the probe's weapons, enemies, clouds, abilities |
| `js/sim/units.js` | Drones and defenders: stats, deployment sync, AI, signatures |
| `js/sim/stats.js` | Every derived number, rebuilt when something is bought |
| `js/sim/bot.js` | The auto-player (tests, balance, attract) |
| `js/sim/data/*.js` | Planets and creatures, the skill tree, upgrades, drones, research, legacy, protocols |
| `js/view/view.js`, `sprites.js` | Canvas 2D drawing, effects, the sprite atlas |
| `js/ui/ui.js`, `panels.js` | Screens, HUD, abilities, layout, toasts; the six panel tabs |
| `js/audio.js`, `js/input.js`, `js/save.js`, `js/fmt.js`, `js/rng.js`, `js/config.js` | Sound, input, storage, number formatting, RNG, tuning |

## Testing

See [dev/README.md](dev/README.md). `simtest.mjs` checks purity, the data tables, every rule, determinism and a save
round trip, 20 minutes of bot play per seed with invariants, and the balance bands. `browsertest.mjs` drives the real
game on desktop (real clicks and keys from the title through a boss, a takeover, a launch and time away), on touch-only
phones in both orientations, and with storage blocked.

## Balance notes

Tuned with `dev/balance.mjs` (the macro bot plays at dt 0.1 s; ~10 hours of game a few seconds).

| Takeover (minutes) | Ferrum | Verdance | Mirefen | Glacia | Neon Prime | Aurelith | Total |
|---|---|---|---|---|---|---|---|
| Active bot (taps 3/s, comets, casts, shops every 3 s) | 31 | 17 | 26 | 27 | 41 | 60 | ~3.4 h |
| Casual bot (no tapping, shops every 30 s, half the comets) | 110 | 55 | 30 | 20 | 44 | 37 | ~5 h |

What the bot found:
- **Tapping (v1.1.0):** the first tap numbers let both bots clear every world at the wave pace again.
  Tap *damage* was the culprit: the Auto-Tapper behaved like a second, cheaply upgraded gun. Auto-taps now hit for a
  quarter and pay half, the Auto-Tapper caps at 10 levels, and a manual tap hits for 0.35× a shot.
- **A Warden behind three healers could never fall** (a casual bot sat on wave 50 for over four hours with no
  downs): healers no longer heal bosses, and rage compounds instead of being capped.
- With the first numbers the bot took every world in ~11 minutes (the wave pace itself): enemy growth too low.
- New seeds died on wave 1 of later worlds: the planet multiplier needed a share passed into the seed (`GEN`).
- An Aurelith wave could stall for hours: Assimilators healing Shard Sentinels behind armour out-healed the probe.
  Waves now rage after 75 s.
- A bot that spread its skill points got *weaker*: one damage node dominated. Spike Rounds went from +12% to +10%
  and the arc, cloud, tesla and ion attacks were roughly doubled.
- The bot used to spend every point on the first node it could afford and never saved for a 2-point node; now it
  saves for its plan.

Asserted in `simtest.mjs`: all six worlds within 8 h (active) and 12 h (casual); the first between 25 and 70 min;
casual clearly slower; the first world 15–70 min for an active bot; every world over 12 min; Aurelith the hardest; the probe goes down at least once; all 18
bosses assimilated.

## Open questions / next steps

- A human pass on real hardware: the bot is not a person, and headless Chromium is not a phone.
- Sprite animation is code-driven (bob, waddle, squash); hand-made walk frames would read better.
- Sector 2+ reuses the six worlds' art.

## Changelog

### v1.4.0 (2026-12-01)
- Tooltips on the HUD, tabs, abilities and every buy button (mouse hover; long-press on touch shows the tip instead of
  pressing). Unavailable buttons use `aria-disabled` so they stay hoverable and say what they wait for.
- The drone cap line links to Swarm Doctrine (Skills › Command) and Swarm Templates (Legacy), jumping to and
  highlighting the card.

### v1.3.0 (2026-11-30)
- Cloud saves (the site's shared sign-in). Creature intel cards with health, damage and traits. Walls marked in the
  HUD, failure analysis (+8% a failure at the same wall), Comeback achievements, momentum wave skips.
- Rebalanced for "fail, then claw back with upgrades": only tanks and melee hold creatures (4 and 2 at once), repair
  slows to 35% under fire, enemy damage base 7 and ×1.13 a wave, tap damage 0.25×. Measured with `dev/pressure.mjs`.
- Fixed: buying Integrity made the probe look nearly dead (current integrity now keeps its fraction).

### v1.2.0 (2026-11-30)
- Every tap fires a bolt from the probe; hit flashes, a low-integrity haze and heartbeat, and a broken-probe and
  time-rewind sequence before falling back (with a new rewind effect and voice line).
- Fixed: an effect could expire on a slow frame before it was drawn.
- Fixed: the title's last "L" was cut off by the real pixel font (tests had stubbed the font); the logo now
  shrinks to fit and the browser test uses real fonts.

### v1.1.0 (2026-11-30)
- Tapping: every tap or click pays nanites and zaps the nearest creature, a combo, five tap upgrades with an
  offline Auto-Tapper, a first-time hint. 64 achievements on their own Awards tab with progress bars.
- Fixed: a Warden behind healers could never fall; healers skip bosses and rage compounds.
- Fixed: tap numbers hid passing data comets; the comet now draws on top with a DATA label, its catch ring is
  wider (2.2), and tests prove tapping never changes the comet schedule or steals one.

### v1.0.0 (2026-11-30)
- First release: six worlds, 24 creatures, 18 assimilable bosses with trees, a 41-node skill tree, 4 abilities,
  4 drone kinds, 8 research projects, 12 legacy upgrades, 42 protocols, comets, offline progress; ElevenLabs pixel
  art, music, effects and voice.
