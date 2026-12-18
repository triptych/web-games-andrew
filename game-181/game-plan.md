# Tideline: game plan

A slow walk along a beach. The owner asked for: *"Recreate the experience of walking along a beach, feeling the sand
and water ebb and flow, and discover ocean treasures, flotsam, pretty rocks, small animals, and small treasures lost
to time like a locket, or some sea glass. Use three js and make the water simulation very realistic but keep the vibe
very chill. Walks in the daytime, in the evening show a cozy workshop where you can look at your discoveries, make
little art pieces, and look out at the beach at sunset"*, then *"Use elevenlabs for art and sound"*. The title is
ours; none was given.

Nothing can go wrong. There is no fail state, no timer pressure beyond the sun going down, no money. The pleasure is
the water, the finding, and the evening.

## The day

1. **Morning.** A card with the weather ("A storm in the night. The sea has emptied its pockets.") and when low tide
   is. You start on the steps of the hut on the dune.
2. **The walk** (7 minutes of real time for 8 am to 5 pm). Walk anywhere on 260 m of beach, from the dunes to knee
   deep (the sea stops you at 0.3 m). The swash runs up and back every 9 s; the tide turns through the day and the
   waterline moves with it. Things glint on the sand: kneel (Space / ✋) beside one to pick it up. Kneel near an
   animal (from far enough away that it doesn't run) to sketch it. Footprints fill in when the water runs over them.
3. **Dusk** (the golden hour comes at 85% of the day, then you walk home on your own at 5 pm; or press ⌂ or the door
   whenever you like).
4. **Evening in the workshop.** The camera goes inside. *Make* (the bench), *Shelf* (what you have, and your
   pieces), *Journal*, *Letters*, *Window* (just look at the sunset), *Sleep* (the next morning).

## What there is to find ([js/sim/data/finds.js](js/sim/data/finds.js))

48 journal entries:

- **40 finds** in five kinds: 10 shells, 7 sea glass, 7 stones, 7 flotsam, 9 treasures (a marble, a willow-pattern
  shard, a button, a clay pipe, a coin, a key, a pocket watch, a silver locket, and a bottle with a letter in it).
  Each turns up in one zone: dry sand above the wrack line, the wrack line, wet sand, the swash edge (washed up by
  waves during the day), rock pools, or the rocks at the far end. Some only appear from a given day, some only after
  a storm, and some are half buried (they show as a small bump, not a glint).
- **8 creatures** to sketch: hermit crab, shore crab, sandpiper, gull, starfish, anemone, moon jelly, the seal.
  Sandpipers chase the swash edge and run from you, gulls lift off, crabs scuttle and hide; pool creatures only show
  when the pool is exposed.
- **5 letters** from Ada to Tom (1951 to "years later"), one in each bottle. They tell why there is a workshop, and
  where the locket went.

Day 4 is always the morning after a storm, so a new player sees one early. A find not yet in the journal becomes
three times as likely once it has been possible for two days, so nobody waits forever for the last one.

## The evening ([js/bench.js](js/bench.js))

A piece is a base plus 1–14 finds laid out by hand: drag to place, turn, scale, take off. Bases: a plank (free), a
driftwood board (2 driftwood), a slate tile (1 slate), a rope wreath (1 rope). Treasures stay on the shelf. The sim
validates and consumes the parts, gives the piece a title from what it is mostly made of, and you can rename it.
The six newest hang framed on the back wall; the shelves show what you've found; letters and sketches are pinned to
the board.

## Architecture

The sim/view layout: a pure, seeded sim in `js/sim` (fixed step 1/120 s, `step(G, inp, dt)` for the walk,
`act(G, cmd)` for home, craft, rename and sleep, events drained by `main.js`), a three.js view in `js/view`, and a
bot that plays through the same input.

- **The swash and the surf.** [js/sim/shore.js](js/sim/shore.js) owns the beach profile (a 3.5% slope), the tide,
  and each wave's run-up as a function of x and t (a seeded amplitude per wave, an alongshore phase so the front is
  never a straight line, a fast rise and a slower backwash). The same formulas are compiled into GLSL
  ([js/view/shaders.js](js/view/shaders.js) `COMMON`), so the water you see and the water that wets your feet are
  one thing.
- **The water** ([js/view/shore3d.js](js/view/shore3d.js)). One camera-following grid. Crests travel shoreward at
  2 m/s in step with the swash clock, grow until they are depth-limited (H ≤ 0.6·depth), then steepen and break, a
  section at a time; broken crests carry foam. On top: chop, two drifting ripple normal maps, Fresnel reflection of
  the same sky function as the dome, a sun glint, depth-based colour and transparency (you see the sand through the
  shallows), light through thin crests, whitecaps when it's breezy, and the swash sheet: a lacy lip on the way up,
  a thin film sliding back, its edge frilled and faded so there is no hard line.
- **The sand** knows where the water was: damp, glossy for a moment after the backwash, a lace line where each wave
  stopped, the wrack line, caustics under the water, ripples, marram on the dunes.
- **The workshop** ([js/view/workshop.js](js/view/workshop.js)) is modelled inside the same hut you see from the
  beach, so the window looks at the real sea and the real sunset.

## Art and sound (ElevenLabs)

Everything painted or recorded is ElevenLabs, and everything has a code-made fallback:

- 48 watercolour journal icons (three 4×4 sheets on magenta, cut by [dev/art/slice.py](dev/art/slice.py)) and the
  title painting; prompts are written from the data by [dev/art/prompts.mjs](dev/art/prompts.mjs).
- Music for the walk and the evening, surf and workshop ambience loops, 18 effects (footsteps on dry, wet and in
  water, a wave, picks by kind, a treasure, the sketch, the door, the cork, a gull, a sandpiper…).
- Clem, the Pocket Garden character (a hermit crab in a teacup), with a Lounge sprite and three gifts.

## Testing

[dev/simtest.mjs](dev/simtest.mjs) and [dev/browsertest.mjs](dev/browsertest.mjs); see [dev/README.md](dev/README.md).
Balance by the bot: on every seed it fills the journal and reads all five letters by about day 9–12.

## Open

- Nobody has played it by hand, and it has only run under SwiftShader and emulated phones; the frame rate on a real
  phone is unknown (`?q=low` halves the grids).
- The music was not listened to end to end.
