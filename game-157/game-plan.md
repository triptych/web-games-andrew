# EBBTIDE

**Genre:** Reverse RPG: turn-based tilt-shift JRPG where the hero loses a power at every step and gives what he loses to his friends
**Engine:** three.js r165 (sim/view layout). Figurines made with Meshy, paintings with fal (Nano Banana 2), music, sound effects and voices with ElevenLabs. Every model has a hand-built stand-in and every sound a synth fallback, so the game plays if any file fails to load.
**Status:** v1.0.0

---

## Concept

Corwen Hale, Archmage of the Ninth Circle, has just won the war. The dying Hollow King, Vaskhar (who was once his best friend), curses him to *unbecome*: his level will only fall, and every spell will leave him the way it came, one at a time, remembered once as it goes. Corwen decides to spend the time he has left walking south to Saltmere, the seaside town where he was happiest as a boy, to retire.

On the way he gathers four friends, gives each of them a relic they need (a relic he can no longer keep), restores the grey, Hollowed creatures and villages of the kingdom, and arrives at the sea at level nothing, held up by the people he gave everything to. One of them becomes his partner and looks after him.

It riffs on HD-2D JRPGs (tilt-shift dioramas, side-on battles, Shells/Breaks/Boosts-style combat), on the "losing a skill per level" idea turned into the main decision, and on dating-sim camp evenings. Tone: warm, funny, sad, never grim.

## Core loop

Walk a node on the road → a scene, a battle, a camp or a village → after a battle the curse drains levels → when the level crosses an Ebb threshold, **choose one thing to let go of** → at camps spend moments with friends → at a chapter's boss the land behind you gets its colour back → the next chapter, a little weaker, a little less alone.

## Mechanics

### The curse (`js/sim/curse.js`)
- Corwen's level starts at 99 and only falls. His stats are a function of it (`corwenStats` in `data/party.js`): at 99 he has ~830 HP and 138 magic; at 2 he has ~105 HP and 16.
- A won battle drains `CHAPTERS[ch].drain` levels (+1 for a boss), never below the chapter's floor; the chapter's end drops him to the floor.
- **Ebbs** happen when the level reaches a threshold: 90, 80, 70, 62, 54, 46, 38, 30, 22, 15, 9, 4 (twelve Ebbs). At each the player releases exactly one thing:
  - a **spell** (14 in the spellbook) is forgotten for good, and its memory is shown once;
  - a **relic** goes to its **keeper**, who must already walk with Corwen: Aegis → Pell (Dawnguard, Sunder), Conch → Marisol (Call the Deep, Lullaby of the Shoals), Lantern → Ilo (Small Mercies), Ring → Kestrel (Unbound, +4 speed; until then her oath-brand burns 5% of her health every turn). The Starwood Staff has no keeper.
  - Held relics help Corwen (the Aegis −15% party damage, the Conch +6 MP a turn, the Lantern 4% regen, the Ring +25% magic, the Staff +20% magic and −20% MP). Giving one away trades Corwen's power for a friend's, plus 25 bond.
- 19 things, 12 Ebbs: seven are still held at the last battle, where **Let Go** spends them.
- After the last battle the **Last Ebb** releases whatever is left and Corwen reaches level 0.

### Battles (`js/sim/battle.js`)
- Round-based. At the start of a round every unit is ordered by speed (+ a small random jitter). The player commands each party member on their turn; foes act by weighted choice.
- **Shells and weaknesses.** Each foe has a Shell (2–12) and 2–6 weak kinds (five weapons: blade, spear, bow, staff, dagger; seven elements: fire, frost, storm, light, shadow, earth, tide). A hit of a weak kind does 130% and cracks one Shell point; any other kind does 75%. Weaknesses are hidden (**?**) until a hit of that kind lands, and stay known for that foe kind (`G.known`).
- **Break.** At Shell 0 the foe is Broken: it loses its next turn, takes double damage until then, and its Shell comes back whole after the lost turn. Breaking a foe that is gathering power (a telegraphed wind-up, ×2.6 on its next blow) cancels the blow.
- **Embers.** A unit gains an Ember at the start of each turn (max 5), except the turn after it spent some. Spending 1–3: an attack hits 1+n times, a skill's power grows by 70% per Ember.
- Commands: Attack, Skills (MP), Items (Tonic: half health; Sea Salts: revive at 40%), Defend (half damage, +1 Ember), and in the last battle **Let Go** (Corwen releases something he still holds: −3 Shell on every foe, +1 Ember for the party).
- Beaten foes are **restored**, not killed: they leave **Gratitude** and a line about who they were.
- **Resolve.** Each defeat in the same battle makes the retry kinder: +10% attack, magic and guard per defeat, up to +50%. Retries start at full health. You can also retreat to the chapter's last camp.

### Camps (`campAct` in `js/sim/game.js`)
- Arriving heals everyone. The first visit gives **3 moments**. Each moment: **Talk** (+6 bond, a chat line), **Give a gift** (a trinket: +24 loved, +14 liked, +6 other), or a **Kindness**: spend a spell Corwen still knows on one friend (+14, a short scene, once each). A spell already released cannot be spent kindly; the camp shows it crossed out.
- **Hearts** at 20, 45, 75, 110 and 150 bond. Each new heart unlocks a heart scene (free, 5 per friend, 20 in all). Two hearts: +8% stats, four: +8% more.

### Villages
- Each of the seven villages has three restorations costing Gratitude (3–12), giving Tonics, Sea Salts, trinkets and bond, and lighting the village's windows on the map.

### The ending
- The partner is whichever of Marisol, Ilo or Kestrel has the most bond (Pell becomes family, not a partner). Each has their own ending illustration and scene; every companion gets an epilogue line; the credits list what Corwen let go of.

## Content

| | |
|---|---|
| Chapters | Prologue (the Hollow Citadel) + seven: the Ashen Marches, the Long River, Greyfen, the Thornwood, Skyreach Pass, the Lantern Coast, Saltmere |
| Road | 39 nodes: 27 battles (7 bosses, 6 optional side roads), 8 camps, 7 villages |
| Foes | 26 kinds on 18 Meshy figurines (colour variants share a model) |
| Party | Corwen + Pell (blade), Marisol (spear, tide), Brother Ilo (staff, light), Kestrel (bow, dagger, shadow) |
| Spellbook | 14 spells, each with a memory; 5 relics, each with a memory |
| Story | ~35 scenes, 20 heart scenes, 3 endings, 5 epilogues, 24 kindness moments, 24 chat lines |

## Story

See `js/sim/data/scenes.js`. Beats: the last battle with Vaskhar and the curse; Pell finds his mother's wizard at the broken gate; Emberwick's ox; Marisol stuck at the frozen lock; Brother Ilo sweeping the steps of a drowned abbey; Kestrel, sworn to kill Corwen, who decides "it doesn't say when"; Wennick's grave and the truth about Vaskhar; the storm where the party carries him; the first sight of the sea; the Grey Tide; Saltmere waiting, and the Echo of Vaskhar in the lighthouse, offering him the chance to hold on. He lets go.

## Controls

| Action | Keyboard | Gamepad | Touch |
|---|---|---|---|
| Move through menus, the road | Arrows / WASD | D-pad | Tap |
| Choose, continue | Enter / Space / Z | A | Tap |
| Back, pause | Esc / X | B / Start | ❚❚ |
| Embers − / + | Q / E | LB / RB | − / + |
| Journal | J | Select | ❦ |

## Look and sound

- **Stage** (`js/view/stage.js`): ACES tone mapping; RenderPass → sanitize (non-finite → black, cap 6) → bloom (threshold 1.05: only real glows) → tilt-shift (a sharp horizontal band, a 9-tap blur growing above and below) → grade (warmth, saturation, vignette, grain, a curse "hollow" that drains colour during Ebbs) → output. Graphics "low" skips the chain.
- **Road** (`js/view/world.js`): a 120 × 230 heightfield with the Citadel crag, the river Aldwater, the Greyfen flats, the Skyreach ridge and its pass, and a wavy coast; per-vertex colour that blends from grey (Hollowed) to full colour by how restored each chapter's band is; instanced trees, wheat rows and hayricks; dot-paths like a board game; node markers (banners, crystals, campfires, cottages that light their windows as villages are restored); landmarks (Citadel, windmill, lock, abbey, giant oak, observatory, the leaning lighthouse). The party walks as painted figurines in a line, the camera hangs high on a long lens.
- **Battles** (`js/view/battle.js`): a tabletop stage with a mottled painted floor, scenery behind and beside it, the region's fal painting as a far backdrop; party right, foes left; foes drawn Hollowed (a shader patch: ash grey with a violet rim) until restored, when the colour flows back and they rise away.
- **Painted layers**: scene backdrops with a slow Ken Burns drift, portraits in the dialogue box, ending illustrations, icon sheets (kinds, relics, trinkets).
- **Sound** (`js/audio.js`): nine ElevenLabs music loops crossfaded by mode, 18 effects, two ambience loops, 29 voice lines (23 story lines voiced at the exact line, 6 battle barks rate-limited). Voices duck the music. Synth fallback for every effect.

## Module overview

| Path | Responsibility |
|---|---|
| `js/main.js` | Boot, the frame loop, input routing, the presentation gate (walks, transitions, battle animation), music, saving, debug hooks |
| `js/sim/game.js` | `newGame`, `act(G, cmd)`, the flow queue, scenes, the road, camps, villages, the ending, `serialize`/`deserialize` |
| `js/sim/battle.js` | The battle engine: setup, turn order, commands, damage, Shells, Breaks, Embers, foe AI |
| `js/sim/curse.js` | Levels, Ebbs, releasing, bond |
| `js/sim/bot.js` | The bot (battles, the road, camps, villages, Ebbs) and `releaseValue` |
| `js/sim/data/*.js` | Skills, memories and relics; party, kindnesses, chats and trinkets; foes, foe skills, tiers and encounters; chapters, nodes and villages; the script |
| `js/view/` | `stage.js` renderer and post, `world.js` the road, `battle.js` the battle stage, `models.js` Meshy loader + stand-ins + the Hollowed shader, `fx.js` particles |
| `js/ui/` | `ui.js` screens, HUD and panels, `dialogue.js` the dialogue box, `battleui.js` the battle interface |
| `js/audio.js`, `js/input.js`, `js/save.js`, `js/rng.js`, `js/config.js` | Sound, input, guarded storage, seeded RNG, tuning |

## Testing

See [dev/README.md](dev/README.md). `simtest.mjs` (≈990 checks) covers purity, data integrity (every link, scene, voice file, model, portrait), the battle rules, the journey, determinism and save round trips (mid-battle, mid-scene, at camp, at an Ebb), and has the bot play the whole game on several seeds with four release policies, printing the balance table and asserting its bands; every ending is reached. `browsertest.mjs` drives the real game on desktop, two touch phones and with storage blocked.

## Balance notes

Tuned with the bot (`SEEDS=4`, lowest party health reached in a fight, averaged by chapter):

| bot | ch II | ch III | ch IV | ch V | ch VI | ch VII | losses |
|---|---|---|---|---|---|---|---|
| wise, perfect | 58% | 51% | 40% | 25% | 18% | 34% | 0 |
| wise, skill 0.45 | 54% | 53% | 23% | 22% | 13% | 13% | 2 |
| foolish release, perfect | 62% | 61% | 28% | 15% | 9% | 24% | 0 |
| foolish release, skill 0.7 | 54% | 53% | 28% | 16% | 7% | 24% | 0 |

- What the table found: with flat damage and no resistance, releasing the wrong things cost nothing. Making off-weakness hits do 75% and bosses wind up twice as often made the choice bite: a "foolish" bot (lets go of the most useful thing first) ends chapter VI fights at 7–9% health and fights 30% longer.
- A foolish weak bot once lost the Grey Tide 128 times in a row: a wall. Two fixes: **Resolve** (+10% per defeat in the same battle) and retries at full health (a party that arrived nearly dead used to retry nearly dead forever). Bands in simtest: the wise bot loses at most about once a game, chapter I stays gentle, chapter VI pushes even the wise bot below 30%, foolish releases end chapters V–VI lower, and no run needs 25 retries.

## Open questions / next steps

- A human pass on real hardware: the bot is not a person, and SwiftShader is not a GPU. Whether 12 Ebbs feel like the right rhythm, and whether the memories land, only a person can say.
- Kestrel's figurine came back younger and more lightly dressed than her portrait; a retexture or a new model would match the art better.

## Changelog

### v1.0.1 (2026-12-05)
- Fixed: foe name tags flickered in battle on a phone held upright (a back-and-forth tag layout); they now keep fixed places and ease apart smoothly. Browser test checks it on both phones.

### v1.0.0 (2026-12-02)
- First release: the reverse-RPG curse with 12 Ebbs and 19 things to lose, each with a memory; relics given to the friends they belong to; Shell/Break/Ember battles with 26 foe kinds and 7 bosses, restored rather than killed; Let Go in the last battle; camps with talks, gifts and spells spent kindly, 20 heart scenes; seven villages to restore; three endings.
- Tilt-shift overworld diorama that regains its colour as Corwen walks south; battle dioramas with painted backdrops; 23 Meshy figurines; 30 fal paintings; ElevenLabs score, effects and voice cast.
- simtest (purity, data, battle, journey, determinism, bot + balance bands, endings) and browsertest (desktop, two touch phones, blocked storage).
