# LANTERNFALL — Game Design Blueprint

> The luxury liner *Aurelian Grace* has broken apart above the storm world Kessra, and her escape pods are scattered
> across its surface. You command the *Lantern*, a small orbital rescue ship with a crew of six. Your employer,
> Halvorsen-Teague Dynamics (HTD), has a second order for you: recover TEMPEST, an experimental weapon that came down
> with the wreck. Captain Mara Sable's Corsairs are digging for the same thing. You have twelve days, a tank of fuel and
> a med bay with four beds.

The game is single-player, in the browser, with no build step. It uses three.js r165 and vanilla HTML, CSS and ES
modules. Art comes from fal, sound and voices from ElevenLabs, and 3D models from Meshy. It plays on desktop (mouse and
keyboard or a gamepad) and on phones (a touch deck).

---

## 1. High concept and pillars

**One sentence.** Run a rescue ship by day: crew, beds, fuel and a spreading illness. Then drop to the surface as a
fast, Quake-style first-person shooter to pull survivors out of storms, lava and pirate fire. Each choice decides who
gets home and what happens to the weapon.

### Pillars

1. **Every bed is a choice.** Fuel, med supplies, beds and crew hours are always short. Every drop spends fuel and
   tires the crew. Every patient in holding is someone you did not have a bed for.
2. **Fast hands, heavy heart.** The surface is quick and physical: strafe-jumping, hitscan and splash weapons, and
   telegraphed attacks you can read and dodge. What happens there carries back to the ship as wounds, ammo, survivors
   and samples.
3. **The planet is the enemy, but it is also the answer.** Storms, ash, lava and the Glassbloom fungus kill people.
   The cure is made from the same planet.
4. **Moody yet hopeful.** The world is cold and the company is colder. People are warm, and the game rewards keeping
   them.

### How "moody yet hopeful" shows in the design

| Layer | Moody | Hopeful |
|---|---|---|
| **Mechanics** | The storm builds over every drop (lightning comes faster, the fog closes in). Suit oxygen is the clock. Survivors in holding decline every night. The illness spreads and kills. HTD cancels your resupply when you disobey. | Each recovered survivor gives something back: Lottie raises morale, Celeste's singing eases fatigue, Dev volunteers in the Med Bay, Ilya knows the winds and cuts fuel costs. Recoveries lift crew morale. The cure turns the illness around. The *Lantern Light* ending is reachable without the weapon. |
| **Visuals** | Low-resolution "retro" rendering (about 360 lines, nearest-filtered textures), fog, ash and rain, slate, teal and ash grey. Kessra seen from orbit is a bruised storm ball. | The *Lantern*'s amber running lights, warm med-bay portraits, amber beacons on pods. The endings' art moves from embers to dawn. |
| **Audio** | Wind and thunder loops, a tense storm cue, the screech before a creature lunges. | A warm orbit theme on the ship, voices that duck the music: Okafor's quiet reassurance, Brandt on comms guiding you. |
| **Writing** | HTD speaks in directives ("Resupply is a privilege extended to captains who follow directives"). Sable is charming and ruthless. Deaths are named in the night report. | Short, human crew bios. Survivor perks written as small kindnesses. Each of the sixteen survivors gets an epilogue line at the end. Even the dark ending leaves a beacon pulsing for the next ship. |

---

## 2. Core loop and mode transitions

```
 ┌───────────── DAY (orbit, the ship screens) ─────────────┐
 │  Bridge: the mission board, comms, the TEMPEST choice   │
 │  Crew: stations, fatigue, morale, injury                │
 │  Med Bay: beds, quarantine, holding, cure doses         │
 │  Lab: research   Engineering: power, upgrades, refining │
 └──────────────┬──────────────────────────────────────────┘
                │ Brief & launch (fuel − cost; away team +22 fatigue)
                ▼
 ┌──────────── DROP (first person on Kessra) ──────────────┐
 │  drop pod lands → objectives → extract: hold the LZ     │
 │  storm builds · suit O₂ runs down · creatures/Corsairs  │
 └──────────────┬──────────────────────────────────────────┘
                │ extracted / aborted (Esc) / downed
                ▼
 DEBRIEF (survivors in, loot, wounds, ammo) → NIGHT (treatment, illness,
 spread, deaths, recoveries, research, Corsairs, HTD) → next DAY … day 12 or Break Orbit → ENDING
```

- **One drop a day.** The board offers every rescue that Sensors has found, plus side jobs (recon and resource) and
  any weapon leads that are open. Each mission shows its biome art, threat pips (1–4), fuel cost and reward.
- **What the ship sends to the surface** (`loadout()`): the away team's abilities (two at most), the guns you have
  bought, the ammo in stock, armour from Hardsuit Plating, oxygen from the suit tanks, the commander's health, and
  any research that changes the surface (Storm Modelling lengthens telegraphs; Fauna Pheromones cut creature
  numbers). Dropship seats limit how many survivors one trip can bring back.
- **What the surface sends back** (`applyResult()`): rescued survivors (into holding until you place them), loot (med,
  samples, materials, fuel, intel, clues), the ammo you have left, the commander's health, and the TEMPEST core if
  taken. A downed commander loses everything carried, the away team is injured, and crew morale falls.
- **The economy.**

| Resource | Spent on | Comes from |
|---|---|---|
| Fuel | Every drop | Fuel cell recovery missions, refining salvage, HTD resupply |
| Med | Each treated patient, every night; 2 per cure dose | Caches, HTD resupply |
| Materials | Upgrades; one a night for the Armory | Salvage drops and pickups |
| Samples and clues | Research | Recon, sampling, survivors who know things |
| Intel | Unlocks weapon leads | Recon, sensors |
| Hull | Lost to Corsair boarding raids | Patched by Engineering |

- **The trade-off.** TEMPEST needs three weapon leads, and the Corsairs gain ground every night. Each lead they reach
  first is lost. At 100 they lift TEMPEST out. Every lead you chase is a day a pod sits in the storm: frail survivors
  lose 7 HP a night down there, and the marsh pod can catch the Glassbloom.

---

## 3. Orbital management and the illness and cure

### Crew

There are six specialists. Each has skills (1–3) at certain stations and one ability on the surface.

| Crew | Role | Best stations | Away-team ability |
|---|---|---|---|
| Dr. Inés Okafor | Medic | Med Bay 3, Lab 2 | **Stim**: heal 45; pods stabilise twice as fast |
| Tamsin Reyes | Engineer | Engineering 3, Armory 2 | **Sentry**: an auto-turret for 20 s |
| Kofi Asante | Scout | Sensors 2, Armory 1 | **Sonar**: see everything through rock for 8 s; +10% speed |
| Yuki Brandt | Sensors and comms | Sensors 3, Lab 1 | **Lull**: no lightning, vents or rockfall for 10 s |
| Hollis Grieve | Security | Armory 3, Engineering 1 | **Barrage**: a mortar strike where you aim |
| Dr. Priya Nandakumar | Xenobiologist | Lab 3, Med Bay 1 | **Calm**: stun creatures within 16 m; double samples |

**Stations:**

| Station | What it does |
|---|---|
| Med Bay | Healing speed; slows the illness in treated patients |
| Engineering | Power; hull repair |
| Sensors | Finds pods sooner, slows the Corsairs, earns intel |
| Lab | Research speed |
| Armory | Presses ammo from materials; repels boarders |
| Rest | Fatigue −38 and morale +6 a night |
| Away Team | Drops with you |

**Fatigue** rises 12 a night at a station and 22 per drop. At 80 or more, morale falls and work suffers. **Morale**
moves with deaths (−10 for a death aboard, −20 for a crew death), recoveries (+4) and survivor perks. **Injury** comes
from pulling a downed commander out, and heals faster with a medic on duty. **Power** is shared between the beds,
quarantine, Lab, Sensors and Armory. When it runs short, systems shed load to keep the beds warm.

### The med bay

There are three wards, plus the mess for those who have recovered:

| Ward | Each night |
|---|---|
| **Beds** (4, +2 per expansion) | 1 med and 1 power: +10 HP plus 4 per Med Bay point. Spread chance 10% |
| **Quarantine** (2, +2 with the wing) | 1 med and 2 power: +6 HP plus 3 per point. No spread to others |
| **Holding** (no limit) | −7 HP. The illness advances fastest here (70%), and spread is 24% per contagious patient |

A patient at 100 HP who is not infected recovers. They move to the mess, give their perk, and may volunteer at a
station (+1 skill there). Overcrowding is how outbreaks begin. When the beds are full, new arrivals wait in holding,
where one contagious patient can infect everyone else.

### The Glassbloom: how the illness progresses

The illness comes from a fungus seeded around the TEMPEST crash in the Glass Marsh. Some survivors arrive infected,
and the marsh pod can catch it while it waits.

| Stage | What you see | Effect each night |
|---|---|---|
| 0 Incubating | Nothing, unless the pathogen has been identified | Not contagious, but advances |
| 1 Symptoms | Fever, glassy skin | Contagious. A recovered survivor collapses back to holding |
| 2 Crystallising | Laboured breathing | −5 HP. The crew lose their station skill. Without the cure, too far gone to go home |
| 3 Critical | — | −16 HP |
| 4 | — | Death |

- **Chance to advance a stage each night:** holding 70%, pod 45%, mess 40%, bed or quarantine 38%. Treatment lowers it
  by 4% per Med Bay point. Identification cuts it by 30%. The antiviral stops it entirely for treated patients.
- **The crew can catch it.** Med Bay staff are at risk while contagious patients are aboard, until Barrier Protocols
  are researched. A crew member who reaches stage 4 dies.

### Investigation and the cure

The cure is built from both phases:

1. **Clues** come from the ship and the surface:
   - studying patient zero (Eli Sandoval);
   - Dr. Mensah's case notes;
   - Nell's sketches of the bloom fields;
   - Conrad Hale, if he talks;
   - the black box recovery;
   - the Bloom Field Survey;
   - the Telemetry Spire lead.
2. **Identify the Pathogen** (3 clues). Reveals hidden infections; the illness advances 30% slower.
3. **Isolate the Agent** (3 samples). An antiviral: treated patients stop getting worse. It also reveals what the cure
   needs. Samples come from fungal sampling, the survey and harvest nodes, and Nandakumar's Calm doubles them.
4. **Synthesise the Cure** (2 samples and a **catalyst**). The catalyst is either an Auric Crystal, from a guarded
   mission deep in the rift that only opens after Isolate, or **the TEMPEST core itself**. Each dose costs 2 med and
   clears one patient or crew member.

Side research: **Barrier Protocols** (protects the crew; halves spread in holding), **Storm Modelling** (longer
telegraphs) and **Fauna Pheromones** (25% fewer creatures).

### The factions in orbit

- **HTD (Director Varga).** The corp meter starts at 55. Every three days, a meter of 25 or more brings a resupply drone
  with fuel, med and materials (more at higher standing); below 25, it is cancelled. Leaving TEMPEST in the ground
  costs 2 a day from day 3. Handing the core over gives +40; using it for the cure costs 45; destroying it costs 35.
- **The Corsairs (Captain Sable).** The search meter rises each night: 7, plus a third of the day, minus Sensors. At 30,
  55 and 80 they strip weapon leads 1, 2 and 3 if you haven't got there first. From 55 they may raid the ship (hull and
  materials; the Armory defends). At 100 they lift TEMPEST. Tracker missions and weapon clashes push the meter back.

---

## 4. First-person planetary play

### Movement and feel (`js/sim/player.js`)

Movement is Quake-style:

- **Ground.** Acceleration is `accel × wishSpeed × dt` toward a run speed of 9.5 m/s, with friction 8. Starts are snappy
  and stops crisp.
- **Air.** Air control has a capped wish speed, so strafe-jumping builds speed beyond the run speed. The simtest
  checks this.
- **Steps and jumps.** Ledges step up to 0.6 m. A jump reaches the 1 m mesas, where pickups sit.

**Weapons**, with kick, bob, sway and a dip on switching:

| Gun | Ammo | Notes |
|---|---|---|
| Arc Pistol | Infinite | Precise |
| Scattergun | Shells | 9 pellets |
| Rivet Rifle | Rivets | Automatic |
| Thermal Lance | Cells | A slow, splashing projectile |

Guns are bought in Engineering. Ammo is shared with the ship's stock and comes back in the debrief.

**Controls:**

| Input | Action |
|---|---|
| WASD or the stick | Move |
| Mouse (pointer lock) or the right-side look pad | Look |
| Click, Ctrl or FIRE | Fire |
| Space | Jump |
| E (hold) | Use |
| Q and F | The two away-team abilities |
| 1–4 or the wheel | Weapons |
| Esc | Pause, with emergency extraction |

A gamepad works throughout.

### Structure of a drop (`js/sim/fps.js`)

1. **Drop.** The pod lands at the landing zone. The objective arrow points to the nearest task.
2. **Objectives** depend on the mission type:

| Type | Objectives | Reward |
|---|---|---|
| Rescue | Reach the pod and hold E to stabilise it (faster with Okafor). The survivors follow | Survivors, if extracted |
| Recon | Recover data cores; stand inside anomalies to scan them | Intel and clues |
| Resource | Harvest nodes (med, samples, materials, fuel cells) | Supplies |
| Weapon lead | Fight through Corsair salvage teams to the wreckage | A lead and a pushback on the Corsairs |
| TEMPEST | Find the core in the marsh. Sable defends it in three phases, calling raiders at 66% and 33% health | The core |

3. **Extract.** Call the dropship and hold the landing zone for 22 s while it comes down. In a rescue, creatures go
   for the pod.
4. **Pressure.** The storm ramps from calm to full over 300 s. Suit oxygen (260 s, +70 per tank) is the clock, and an
   empty suit costs 6 HP a second. Esc offers an emergency extraction (aborted: no survivors) at any time.

### Hazards, each with a telegraph

| Biome | Hazards | Telegraph |
|---|---|---|
| Cyclone Steppe (storm) | Lightning; wind gusts that push you | A glowing ring where the bolt will land; the gust's direction |
| Cinder Barrens (ash) | Vents; lightning | Vents hiss and glow before they erupt |
| Basalt Rift (volcanic) | Rockfall; vents; lava | A shadow ring before the rock lands; lava burns on contact |
| Glass Marsh (marsh) | Spore puffs; toxic pools; lightning | Puffs swell before they burst |

Brandt's Lull silences the storm for 10 s, and Storm Modelling makes every telegraph 50% longer.

### Creatures and Corsairs (`js/sim/enemies.js`)

Every attack has a **windup** the view shows (a rear-up, a glow, a screech) before damage lands.

| Enemy | Behaviour | Counterplay |
|---|---|---|
| Skitterling | A fast swarming biter | Keep moving; use the scattergun |
| Spitback | Lobs acid; a ring marks where it will land | Sidestep out of the ring |
| Basalt Brute | Rears up, then charges in a line | Strafe aside; hit it with the lance |
| Stormray | A flier that circles and then swoops | Watch for the dive |
| Corsair Raider | A blaster with lead and spread | Use cover; at range it misses more |
| Corsair Heavy | Grenades, telegraphed by a ring | Close the distance |
| Captain Sable | A boss: bursts that grow each phase and calls for raiders | Bring armour, the rifle and Barrage |

Walkers follow a shared flow field toward the player, or toward the pod during a rescue hold. Fliers steer directly.

### Levels (`js/sim/level.js`)

Maps are seeded grids of 3 m cells:

- canyons grown by a cellular automaton;
- floor heights from value noise, smoothed so the floor is walkable everywhere;
- mesas you reach by jumping;
- objectives placed by flood-fill distance from the landing zone, so all of them are reachable on foot.

The simtest checks this on 120 maps.

---

## 5. Narrative, choices and endings

### The cast

| Character | Who they are |
|---|---|
| **The crew** | Six bios with small tells (Asante hums when frightened; Reyes's socket set is called "the Choir") |
| **Director Varga** (HTD) | Cold, precise, never raises her voice |
| **Captain Mara Sable** (Corsairs) | Amused and dangerous, and honest in a way the company isn't: she tells you what TEMPEST really is |
| **Sixteen survivors** | From the conductor Augustin Pell (81) to seven-year-old Lottie and her rabbit. Each has a trait, a perk, and sometimes a clue, a weapon lead or a volunteer station |

### Story beats (`js/sim/story.js`)

Comms beats fire once, when their condition first holds. Most are voiced.

| Beat | Trigger |
|---|---|
| Varga's directive | Day 1 |
| Okafor's welcome | The first survivor aboard |
| Sable says hello | Day 2 |
| Symptoms | First seen |
| Holding is full | Beds are full and someone waits in holding |
| Quarantine | First use |
| Varga's priorities | Day 3 with no leads |
| "Wasting" fuel | Many rescues, few leads |
| The first lead | Taken |
| Sable's truth | TEMPEST seeds the fungus; what it does to a sky |
| The Corsairs close in | Their search meter is high |
| Pathogen identified | Research done |
| Cured | Research done |
| The first death | Someone dies |
| A tired crew | Fatigue reaches 85 |
| TEMPEST held | The core is aboard |

### The TEMPEST choice

Holding the core opens a decision on the Bridge:

| Choice | Effect |
|---|---|
| **Hand it to HTD** | Corp +40. Varga's bonus. Crew morale −8 |
| **Use it as the cure's catalyst** | Corp −45. Morale +10. Nandakumar: "TEMPEST will make the cure." |
| **Destroy it** | Corp −35. Morale +6. Grieve: "Nobody gets to turn a sky into glass." |

### Endings (`decideEnding()`)

You can break orbit early, or leave at the end of day 12. Each survivor's fate is one of four:

- **saved**: aboard and well enough to travel;
- **lost**: stage 2 or worse with no cure;
- **dead**;
- **left**: still in a pod.

| Ending | When |
|---|---|
| **Lantern Light** | The weapon kept from everyone (destroyed, used for the cure, or never found but the Corsairs never got it) and 8 or more saved |
| **Company Commendation** | TEMPEST given to HTD (or held) and fewer than 10 saved |
| **Both Hands Full** | The weapon for HTD *and* 10 or more saved: the hardest balance |
| **Ash Tide** | The Corsairs lift TEMPEST, or it is left in the ground with their meter at 70 or more |
| **Dark Lantern** | The hull lost, the crew lost, 3 or fewer saved, or the weapon lost with few saved |

The ending screen shows its art and the stats, then an epilogue line for each of the sixteen survivors, matched to
their fate.

---

## 6. Tech stack and roadmap

### Stack, as built

- **Runtime.** Plain HTML, CSS and ES modules. three.js r165 from unpkg through an import map. No bundler, no
  framework, no npm at runtime.
- **One canvas, two scenes.** `stage.js` owns the renderer and the retro pixel pipeline: a low-resolution backing store
  scaled up with `image-rendering: pixelated`, with a Crisp option. The orbit view and the FPS view each own a scene
  and a camera. The ship screens are DOM over the orbit view; the FPS gun is a separate scene drawn after the world.
- **A pure simulation.** `js/sim/` contains the campaign (crew, wards, illness, research, factions, endings), the
  expedition (movement, combat, enemies, hazards, levels) and the story. It never touches the DOM, three.js,
  `Math.random`, the clock or storage. It is seeded (mulberry32) and stepped at a fixed 1/120 s. The view and UI read
  `G` and drain `G.events`, and every ship action goes through `act()`. This is what lets bots play whole campaigns in
  Node, and makes a save a JSON round trip.
- **Generated media, with fallbacks.**
  - fal `nano-banana-2`: portraits, survivor faces, biome and ending art, the planet map and textures (`dev/art/`).
  - ElevenLabs: music, effects and four voiced characters (`dev/audio/`).
  - Meshy image-to-3D from the fal reference pictures: 12 models (`dev/meshy/`).
  - Every model has a primitive stand-in, and every effect a synthesised tone.

### Module overview

```
js/main.js          boot, the mode machine (title/ship/expedition/debrief/night/end), fixed-step loop,
                    event drain, menus' keyboard/pad, pointer lock, autoplay, debug hooks (window.__lf)
js/config.js        tuning shared with the tests       js/rng.js   seeded mulberry32 + hash
js/save.js          guarded localStorage, versioned saves and settings
js/input.js         keyboard + mouse (pointer lock), touch deck (stick, look pad, buttons), gamepad
js/audio.js         ElevenLabs files, positional effects, music cues, ducking voices, synth fallback
js/sim/game.js      root: newGame, act, stepGame, serialize/deserialize
js/sim/campaign.js  the ship: stations, power, wards, the night, research, upgrades, offers, launch, debrief, endings
js/sim/story.js     comms beats          js/sim/data.js   every table (crew, survivors, pods, biomes, enemies, missions…)
js/sim/fps.js       one expedition       js/sim/level.js  seeded maps       js/sim/world.js  grid collision, rays, flow fields
js/sim/player.js    movement, guns, abilities, use     js/sim/enemies.js  AI with windups     js/sim/combat.js  damage, projectiles
js/sim/bot.js       the FPS bot and the ship bot (three styles)
js/view/stage.js    renderer + pixel pipeline          js/view/orbitview.js  Kessra, the Lantern, the Grace's wreck
js/view/fpsview.js  the surface                        js/view/levelmesh.js  map → meshes      js/view/fx.js  particles, lights, rings
js/view/models.js   Meshy GLBs + stand-ins             js/view/viewmodel.js  the gun in your hands
js/ui/ship.js       the six ship tabs and the briefing js/ui/hud.js  surface HUD      js/ui/menus.js  screens, settings, comms
```

### Roadmap, as it was run

| Phase | Scope | Status |
|---|---|---|
| 0. Prototype | Seeded map, Quake movement, one gun, one creature, the extract hold | Done |
| 1. Campaign core | Crew stations, wards, the night, fuel, missions, debrief carry-over; ship bot | Done |
| 2. Illness and cure | Stages, spread, quarantine, research chain, catalysts, doses | Done |
| 3. Factions and story | HTD resupply and pressure, the Corsairs' search, leads, raids, TEMPEST choice, beats, five endings | Done |
| 4. Full surface | Four biomes, seven enemies, Sable, four guns, six abilities, hazards with telegraphs | Done |
| 5. Media | fal art, ElevenLabs music, effects and voices, Meshy models, retro textures | Done |
| 6. Polish and reach | Touch deck, gamepad, settings (retro or crisp, sensitivity, volumes), saves, accessibility | Done (1.0.0) |
| Later | Animated rigs for creatures (Meshy rigging), a second campaign map, difficulty options, more voiced lines | Ideas |

---

## Testing

See `dev/README.md`. The three harnesses each cover a layer:

- `dev/simtest.mjs`: purity, maps, rules, campaign, endings, determinism, expeditions and the balance table.
- `dev/browsertest.mjs`: the desktop flow from title to ending, both phone orientations, and blocked storage.
- `dev/play.mjs`: a single screenshot, for checking visuals.

Some balance notes:

- The bot saves 9–10 of 16 survivors on average.
- Endings vary by play style: hope tends to Lantern Light; corp tends to Both Hands Full or Ash Tide.
- The final drop wins about half the time without preparation, and more with armour and the rifle.

## Changelog

- **1.0.1**: dead fliers fall to the ground instead of hanging in the air; corpses fade out completely.
- **1.0.0**: first release.
