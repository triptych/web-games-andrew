# Twilight Midway

**Genre:** auto-battler RPG and carnival tycoon
**Engine:** vanilla JS and Canvas 2D on the sim/view layout. Art painted with fal and ElevenLabs; sound made with Web Audio
**Status:** v1.0.0

## Concept

By day four chibi performers walk down a road full of monsters and fight on their own. By night the camp turns into a carnival, and each girl does her real job. What she does at night (her booth, her crowd, her tips) is what makes her strong in the morning, and her skill in battle is her carnival act.

## The loop

1. **Day.** Arrange the squad (two in front, two behind), pack a treat, start the stage. Three waves; the last has a mini-boss, and every fifth stage a boss.
2. **Results.** Gold, tickets, Starlight, materials and experience. A lost battle still pays a little, and the stage waits: there is no dead end.
3. **Night.** Draft someone, staff and upgrade booths, rehearse. Open the carnival for 40 seconds, and catch what floats up.
4. **Next day.** Morale from matched booths lasts one battle.

Stage 20 ends in the **Grand Gala**. The road then goes on for ever, a little harder each stage.

## By day

- Units walk into range, wind up, strike. An attack fills 13 mana, being hit 4, and each second 3. At 100 the portrait glows for 1.6 s. A tap (or 1 to 4) is an **Encore**, 20% stronger; otherwise she casts by herself.
- Front places take 12% less damage. Back places hit 6% harder.
- Monsters have one trait each: hexers drain mana, Cog Pups run past the front line, bosses telegraph a slam that summons, slows, stuns or sweeps.

| Girl | Role | Skill | Booth | Morale |
|---|---|---|---|---|
| Bella | Frontline leader | Grand Opening!: +30% attack speed, shields, a smack | Main Stage | +15% HP |
| Sylvie | Backline marksman | Bullseye Barrage!: six sure crits on the weakest | Dart & Balloon-Pop | +10% crit |
| Mimi | Summoner | Hoop Jump!: a lion cub bites and tanks for 12 s | Animal Show Ring | +12% attack |
| Pip | Assassin | Confetti Cartwheel!: onto the furthest monster, confusion | Acrobatics & Comedy | +12% attack speed |
| Luna | Mystic | Fate's Draw!: three cards of heal, zap or mana | Tarot & Crystal | +25% mana |
| Roxy | Risk and reward | Jackpot Roll!: 1 to 3 a blast, 4 to 6 a huge crit and gold | Spin-the-Wheel | +10% crit |
| Choco | Controller (after stage 5) | Sugar Storm!: a sticky, fizzing cloud and a heal | Cotton Candy Cart | +12% HP |

Lands: Breezy Meadow (King Jelly), Toadstool Forest (Old Man Toadstool), Clockwork Ruins (Grandfather Clockwork), Sugarfrost Peaks (Duke Gobstopper).

## By night

- Anyone can stand in at any booth. In her **own** booth a girl earns double, lifts moods more and fills her morale over the evening.
- The Main Stage brings a bigger crowd, and the booths on both sides of it earn 20% more. The wheel pays 0, 1, 2.2 or 8 times. The ring pays tickets, the tarot tent Starlight, the comedy tent tip stars.
- Booths have five levels for gold, materials and (from level 2) tickets. From level 3 they wear their gilded look.

## Growing

- **Drafts** deal three girls and you choose one. Starlight (10) always brings someone new while there is anyone new. A gold draft costs more each time in one night. Tickets deal again.
- **Stars**: two copies for ★★, three more for ★★★. Each star is +25% to her numbers, a stronger skill and a bigger show.
- **Rehearsals** turn gold into levels, up to a cap that follows the stage and the day.
- **Prize Counter**: tickets for attack, a head start on mana, or more gold in the next battle.

## Controls

| | Mouse / touch | Keys | Gamepad |
|---|---|---|---|
| Encore | Tap a portrait | 1 2 3 4 | – |
| Midway | Drag, wheel, tap a booth | ← → / A D | Stick |
| Main button | Tap | Enter | – |
| Speed | Tap | X | X |
| Menu, close | ☰, ✕ | Esc / P | Start, B |

## Modules

| Path | Job |
|---|---|
| `js/sim/data.js` | Girls, booths, monsters, lands, waves |
| `js/sim/battle.js`, `carnival.js`, `game.js` | The day, the night, and every decision through `act(G, command)`. Pure; one integer of random state lives in `G` |
| `js/sim/troupe.js` | Tags, talents, props, friendship, relics and jobs |
| `js/sim/bot.js` | Plays the whole game through `act` |
| `js/view/` | `assets.js` and `atlas.js` (painted sheets), `battle.js`, `night.js`, `fx.js`, `view.js` |
| `js/ui.js`, `sheets.js`, `shows.js`, `bits.js` | The deck, boss bar and tips; the sheets; scenes, the recruit spotlight and the Gala; shared bits of HTML |
| `js/story.js` | Every word that is spoken |
| `js/voices.js` | Where each loop and each spoken line starts (written by `dev/audio/make.py`) |
| `js/trailer.js` | The opening film: loads on demand, captions, Skip |
| `js/main.js`, `input.js`, `audio.js`, `save.js` | Loop, input, sound, guarded storage |

## How this differs from the brief

The brief first asked for one HTML file with everything drawn in code. It was changed on the way: painted sprites instead of SVG, and the repo's standard layout instead of one file.

## Balance

From `simtest.mjs` (six seeds, or three): good play reaches the Gala around day 21 and loses a battle or none on the way; on Auto around day 23 to 27, with a few losses. Mismatching every booth takes until about day 35, and never opening the carnival gets to stage 14 in 45 days. The endless road stops a good player around stage 40, on day 40 to 48.

Tapping at once must not be as good as choosing the moment. At equal levels against the Duke, saving Encores for his wind-up won 88% of battles, tapping at once 63%, Auto 6% (16 seeds, before the last change to boss health). Three things made that true: bars that fill about half as fast, skills that hit harder for it, and a guard that only a break takes down.

## Open

- A person should play it. The bot taps at once and never hesitates.
- Frame rate and sound on real phones.

## Changelog

### v1.16.0 (2027-01-01)

Seventh round of the critic (8.9 out of 10).

- **The bubble never drinks an Encore you could not have saved**: one asked for between waves, or tapped as the bubble appears, stays on her bar.
- **A warning before the Big one**: "Get ready… keep one Encore!" a few seconds ahead, and the last full bar says READY. The plate no longer shouts NOW! at a squad with nothing left. After a loss Bella says how often his slam landed.
- **Doing what the portraits say pays**: about 20 points more wins in ordinary fights than tapping at once.
- **Stage 19** starts with bars partly filled, so its first Big one can be answered.
- **Nobody is stuck for ever**: foes who beat you twice running get a little more tired each time. Auto Encores face gentler Big ones.
- **Small screens**: the Encore banner sits below the plate, Bella's tip stands in the corner sideways, the Squad page shows all nine girls sideways, and nobody hides anybody on the title.
- **Fixed**: tonight's card steps aside while a new lantern string lights up.

### v1.15.0 (2027-01-01)

Sixth round of the critic (8.9 out of 10).

- **When?** From stage 6 the big one in every stage shrugs off an Encore that comes too soon. Play it while the ring round his feet is gold and he falls over, takes double damage, stuns his friends and fills the squad's bars. Big ones who shoot wind up too, and no longer shake out mana.
- **Who first?** In the middle waves somebody may hold a bubble charm. It shelters the whole wave and drinks every Encore but one kind: the girl with the pink frame pops it and stuns them all.
- **Portraits and plate agree**: READY while an Encore would be wasted, a question mark while nobody can know, NOW! when it is right. Ordinary fights have the plate too.
- **Duke Gobstopper** turns to whoever has done most when every bar is low, so an empty squad is no shelter.
- **Lantern strings**: the first hangs over the Main Stage; the view goes there and the lanterns light one by one, each with its bell.
- **Fixed**: the list of waves on stage 4 ran off small phones; with two kings, a broken one hid what the other wanted; the golden button for staffing marks whichever choice brings more; news covered tonight's card and a pair move's banner; sideways, the Squad page shows the girls at once.

### v1.14.0 (2027-01-01)

Fifth round of the critic (8.6 out of 10).

- **Escorts on upright phones**: the candy cart rolls along behind the back row, and the picture stays on the girls and whoever they are fighting. A boss is always in view while he winds up.
- **Bosses with two tricks** give one order that can be trusted: whom to play and when. Duke Gobstopper no longer asks for anybody while he bluffs, and two kings take turns.
- **Lanterns for the midway**: after the Gala, strings of lanterns to hang at night, each dearer than the last, each worth 2% more gold for good.
- **The smallest phones**: the squad page comes to the girl you tap, the Recruit Tent keeps its buttons in view, and the list of waves takes one row above the squad.
- **Fixed**: Mei and Anaya had no portrait in their Encore banner; Clockwork's dial hid behind the boss bar and the "!"; news piled up over an open page; the nightly page listed a girl once per copy; the save line on the title was hard to read.

### v1.13.0 (2027-01-01)

Fourth round of the critic (8.4 out of 10).

- **Bosses tell the truth**: they turn to the squad before a big move. Old Man Toadstool's lantern goes out and he winks when he is only joking, and Grandfather Clockwork has a clock with a hand to follow. With two tricks at once, one rule gives the words and the colour.
- **Duke Gobstopper** wants the fullest mana bar whether or not it is full, and hits much harder once he has drunk it. Play her first, or a pair move.
- **Upright phones**: the squad never leaves the picture. Foes walk in from the right, with an arrow until they can be seen.
- **Lessons**: the guide shows each boss's trick, and a lost boss fight says what went wrong.
- **The Mushroom Choir** on stage 6: foes shrug off hits while they sing, until an Encore hushes them.
- **Story Mode** has one daybook a night, just before dawn, and none when there is only one line to tell.
- **Carnival**: a grey Upgrade offers the missing materials for gold, forecasts say what they leave out, and the closing page shows what you added. King Jelly pours lemonade and the Duke spins a lollipop.
- **The Gala on phones**: a slim panel sideways, and a stroll along the whole cast upright.
- **Fixed**: the boss bar left on the title after quitting, toasts over a page that has just opened, and a guest star's question lost on a busy evening.

### v1.12.0 (2027-01-01)
- Mei (after stage 10) and Anaya (after stage 15), with two booths that appear when the road has come that far (`plots(G)`, `width(G)`), two skills, two acts (`rise`, `copy`), a fifth pair move.

### v1.11.0 (2027-01-01)
- Critic's round 3, suggestions 6, 7, 8, 10, 11, 12: `keen()` in `battle.js`, `takings()` and `preview()` for the staffing buttons, `GUESTS`/`GUEST_JOBS`, `cast()` in `shows.js` on the new `bg-stage`.

### v1.10.0 (2027-01-01)
- Critic's round 3 (8.2), suggestions 1 to 5, 9, 13, 14. `window4` is 0 during a trick; `dev/simtest.mjs` holds the gap between reading and firing blindly. `closeUp()` and `lens()` frame upright phones.

### v1.9.1 (2026-12-31)
- Walk and hurt poses for the candy monsters (ElevenLabs, `gpt-image-2.5-sunburst`, from `mobs-candy.webp`).

### v1.9.0 (2026-12-31)
- Story Mode: `js/director.js` lets the test bot play at a readable pace and steps back when somebody touches the screen; `G.story` makes foes gentler (`GENTLE` in `js/config.js`).

### v1.8.0 (2026-12-31)
- Critic's round 2, suggestions 6, 7, 8, 13, 15, 16: seven acts (`js/acts.js` draws them, `ACT` in `js/sim/carnival.js` judges them), costumes, mastery, understudies, tiredness that counts, one-time hints, a moving Gala, `battle2`/`boss2`. A boss's guard is .3 and the window is worth five times as much, so timing beats mashing (half the boss losses, 15 s faster).

### v1.7.0 (2026-12-31)
- Critic's round 2 (7.7), suggestions 1 to 5, 9 to 12, 17 and part of 18: early Encores, stoppable slams, boss tricks, a clear stage, upright camera and midway, relics first, a pinned Rehearse button.
- Painted and recorded but not in the game yet: seven Gala costumes, props for seven different booth acts, and a second pair of battle tracks.

### v1.6.0 (2026-12-31)
- Walk and hurt poses for nine monsters, wind-up and beaten poses for the bosses, tall backdrops for upright phones; the last foe of a wave falls before it is cleared away.

### v1.5.0 (2026-12-31)
- Tags, talents, props, friendships, relics, jobs; nightly events, wishes, booth acts, tiredness; 47 scenes, barks, the recruit spotlight and the Gala; new squad, booth, prize and result sheets; backdrops walked once instead of mirrored.

### v1.4.0 (2026-12-31)
- Recorded music and voices with the synth as a fallback; hurt and dizzy poses, knockback, weapon sounds, slow motion; painted icons; a murmur that follows the crowd.

### v1.3.0 (2026-12-31)
- Encores wait, double, chain and pair up. Bosses have entrances, guards, break bars and second phases. Stage rules, a wave forecast, an Auto button, retreat, 3x speed, and a camera for upright phones.

### v1.2.0 (2026-12-31)
- Recruit cards explain themselves and need two taps; Encores can be tapped early; the crowd forecast is true (and tested to within 10%); fighters, health bars and numbers no longer cover each other.

### v1.1.0 (2026-12-31)
- An opening film for new players, and in the menu for everyone.

### v1.0.0 (2026-12-31)
- First release.
