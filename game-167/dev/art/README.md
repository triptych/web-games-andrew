# WORLDBREAK: art

The fighter line-ups and the stages were made with ElevenLabs (the creative flow tools), model **`gemini-nano-banana-2.1`**;
the pose frames (below) with fal's Nano Banana 3:

| What | Images | Settings |
|---|---|---|
| Fighter line-up sheets | 22: a pilot sheet of four (`pilot01`), sheets 01 to 20 of eight, and sheet 21 of four (c165, c166 and the two bosses) | 16:9, 2K (2752×1536) |
| Stage backdrops | 12 | 21:9, 2K (3168×1344) |

## Fighters

The roster is the main character of each of the 166 games in the collection: each game's Messages
character, `avatar/avatar.json` (read by `dev/art/roster-src.mjs` into `roster-src.json`), plus UNTITLED and UNTITLED, Final Build, the
two story bosses. Each sheet was generated **with a reference image**: the eight Pocket Garden portraits of
its fighters in a 4×2 grid (`refs/sheet-NN.png`, built by `sheets.py`), so every fighter keeps their face,
colours and signature item while being redrawn in the fighting-game style.

- `python3 game-167/dev/art/sheets.py` plans the sheets: it writes `refs/sheet-NN.png` and `sheets.json`,
  which holds each sheet's fighters, layout and its **full prompt** (sheets 1 to 20).
- `python3 -I game-167/dev/art/export.py RAW_DIR` cuts the downloaded sheets (`pilot01.png`,
  `sheet-01.png` … `sheet-21.png`) into `art/fighters/<id>.webp` (440 px body height), keys out the magenta,
  mirrors the fighters listed in `flip.json` so all face right, and writes `js/view/spritemeta.js`
  (size, foot anchor, body centre and width).
- `python3 -I game-167/dev/art/heads.py` rebuilds the 96 px head atlas `art/heads.webp` from those sprites:
  it centres each crop on the densest column band in the top third of the body, so staffs and raised
  weapons no longer pull the crop off the face.
- After the export, twelve sprites (c022, c052, c088, c098, c109, c113, c127, c131, c134, c142, c144,
  c150) were hand-cleaned in v1.0.2: the cell cut had left them a small stray piece of the next fighter
  at the sprite's left or right edge (a plank, a blade, a dart, arrow and spear tips, candy-cane bits).
  Each piece was a detached shape touching that edge; it was erased and `heads.py` rerun. Re-running
  `export.py` brings the strays back, so clear them again after any re-export.

Every sheet prompt starts with the same style paragraph:

> Character select line-up for a 2D anime arcade fighting game, drawn in the style of modern hand-drawn fighting games like King of Fighters XV and BlazBlue: bold clean black ink outlines, crisp two-tone cel shading with hard shadow shapes, glossy highlights on hair and armor, saturated colours, confident adult-proportioned anime anatomy for the people (no chibi, no super-deformed heads), dramatic and cool. Creatures, robots and objects stay the creature, robot or object they are, but look battle-ready and tough.

and ends with:

> Background: plain flat solid magenta (#ff00ff) everywhere, no floor, no shadows on the ground, no gradient. No text, no names, no numbers, no frames, no grid lines, no user interface.

### The pilot sheet (four fighters, one row)

```text
Character select line-up for a 2D anime arcade fighting game, drawn in the style of modern hand-drawn fighting games like King of Fighters XV and BlazBlue: bold clean black ink outlines, crisp two-tone cel shading with hard shadow shapes, glossy highlights on hair and armor, saturated colours, confident adult-proportioned anime anatomy (no chibi, no super-deformed heads), dramatic and cool.

Using the attached references: each reference image is the identity of one fighter (their face, hair, colours, costume and signature item). Keep every character recognisable, but redraw them as a battle-ready fighting-game combatant.

Exactly four full-body fighters standing side by side in one row, evenly spaced, each in its own quarter of the image, never overlapping, each one whole from the top of the head to the feet with empty space around them. Every fighter is in a ready fighting stance, body turned three-quarters to the viewer's right, facing right, fists or weapon raised. All four are the same height on screen and fill most of the image height.

From left to right:
1. (Reference 1) Nova Vance, an ace space pilot: a young woman with short red hair, a white and red flight suit, the flight helmet clipped to her belt, a blaster pistol, fierce grin.
2. (Reference 2) Bloop, a friendly green slime creature: a large glossy green slime body with big sparkly eyes and a tiny adventurer hat, two stretchy slime fists raised like a boxer. Keep it a slime, not a person.
3. (Reference 3) Pyrrhax, the Ember Wyrm: a red dragon standing upright on two legs like a fighter, a tiny nightcap, smoke curling from the nostrils, claws ready, embers glowing in the chest.
4. (Reference 4) Hikari, a mech pilot girl: spiky orange hair, a white and orange plugsuit, a glowing energy blade.

Background: plain flat solid magenta (#ff00ff) everywhere, no floor, no shadows on the ground, no gradient. No text, no names, no numbers, no frames, no grid lines, no user interface.
```

### Sheet 21 (the last two fighters and the bosses)

```text
Character select line-up for a 2D anime arcade fighting game, drawn in the style of modern hand-drawn fighting games like King of Fighters XV and BlazBlue: bold clean black ink outlines, crisp two-tone cel shading with hard shadow shapes, glossy highlights, saturated colours, dramatic and cool. Creatures stay the creature they are, but look battle-ready and tough.

The attached reference shows two character portraits side by side; they are the identities of fighters 1 and 2 below (face, colours, costume). Keep them recognisable.

Exactly four full-body fighters standing side by side in one row, evenly spaced, each in its own quarter of the image, never overlapping or touching, each one whole from the top of the head to the feet with empty space around them. Every fighter is in a ready fighting stance, body turned three-quarters to the viewer's right, facing right. All four fill most of the image height.

From left to right:
1. (Portrait 1) Inkwell, the museum cat: a sleek black cat standing upright on its hind legs like a martial artist, white paws and a white bib, big round amber-gold eyes, a tiny museum curator's brass name badge on a ribbon collar, claws out.
2. (Portrait 2) Pip Quillfeather, forest cartographer: a round brown owl standing upright with big amber eyes, a cream speckled chest, a leather satchel of rolled maps, a lantern in one wing and a quill held like a dagger in the other.
3. UNTITLED, the final boss: a tall slender androgynous being made of unfinished placeholder graphics, its smooth body covered in a grey-and-white checkerboard missing-texture pattern, glowing white wireframe lines along every edge, a blank white porcelain mask with a single simple smiley face drawn on it in black marker, a long tattered scarf that dissolves into floating grey pixels and cubes, fingers that trail into wireframe. Eerie, elegant and sad.
4. UNTITLED, Final Build: the same being transformed into a towering armored final form assembled from fragments of many different game worlds: one dragon wing, one robot arm, a wizard's star-covered cloak, a starship fin on its back, a crown of floating broken game cartridges; the mask cracked open to reveal a glowing white void, rainbow glitch light bleeding from the cracks. Larger and more menacing than the other three.

Background: plain flat solid magenta (#ff00ff) everywhere, no floor, no shadows on the ground, no gradient. No text, no names, no numbers, no frames, no grid lines, no user interface.
```

## Pose frames (v1.0.3)

Each fighter also has five pose frames: **punch, kick, special, guard and hurt**. They were made with fal's
**Nano Banana 3** (`google/nano-banana-3/edit`), one sheet per fighter, with that fighter's own sprite
(`art/fighters/<key>.webp`) as the reference image. Each sheet is 2K, 16:9 (2720×1530), a transparent
PNG, with seed 167000 + the fighter's number (UNTITLED 167200, UNTITLED, Final Build 167201).

[poses-src.json](poses-src.json) holds the prompt, the settings and the fal URL of every sheet. Every sheet
used the same prompt. It asks for six frames in a 3×2 grid, IDLE PUNCH KICK on top and SPECIAL GUARD HURT
below, all facing right like the reference. fal's content filter declined c098 and c143. Both were tried
once more with only the HURT frame reworded (a dizzy, cartoony stagger instead of recoiling from a hit;
the wording is under `retries` in `poses-src.json`). c098 came back; c143 was declined again and keeps its
single sprite.

Every sheet fal returned (167, 314 MB) is kept in [poses-raw/](poses-raw/) as `<key>.webp`. They are
lossless: every visible pixel and every alpha value is exactly fal's (each was checked against the PNG).
Only the colour hidden under fully transparent pixels, where fal leaves noise, is dropped, which makes
them about a quarter of the PNGs' 1.2 GB. `poses.py` reads them as they are:
`python3 -I game-167/dev/art/poses.py game-167/dev/art/poses-raw` rebuilds every frame without fal, and
gives byte for byte the atlases and `posemeta.js` in the game.

- `RAW_DIR` is `poses-raw/`, or a folder of `<key>.png` downloaded from the URLs in `poses-src.json`.
- Run `python3 -I game-167/dev/art/poses.py RAW_DIR [PREVIEW_DIR]`. It:
  - finds the empty gap between the rows and the two gaps in each row, and takes every shape in a cell as that frame;
  - scales the sheet so its IDLE frame matches the sprite's 440 px body;
  - writes `art/fighters/poses/<key>.webp` (the other five frames in a row, at 60% size) and
    `js/view/posemeta.js` (each frame's rectangle and foot point).
- The IDLE frame is only the yardstick: standing still uses the original sprite.
- Frames drawn facing left are listed in [poses-flip.json](poses-flip.json) and mirrored. Only c022's hurt
  frame needed it.
- `PREVIEW_DIR` gets contact sheets: each fighter's sprite, then its five frames, on one foot line. Every
  sheet was checked by eye.

`js/view/view.js` picks the frame from the fighter's state and the move's kind (`FRAME_OF`). The wind-up
keeps the sprite. The strike shows the frame from halfway through the startup to partway into the recovery.

## Stages

`python3 -I game-167/dev/art/stages.py RAW_DIR` resizes the twelve renders (`stage-<key>.png`) to
`art/stages/<key>.webp`, 2400 px wide. The floor line of each painting, where the fighters stand, is
`floor` in `js/view/stages.js`; the camera keeps that line on the fight's ground and pans the painting
with the fighters (parallax), so the bottom strip must be open floor.

### `neon`

```text
Background stage for a 2D anime arcade fighting game, painted in the style of the hand-drawn stages of King of Fighters XV and BlazBlue: richly detailed painted anime background art, saturated colours, dramatic cinematic lighting, clean ink lines on the props. A wide side-on panorama at eye level, as if standing at the edge of a fighting arena. The bottom fifth of the image is a flat, open floor strip of glossy wet asphalt with glowing grid lines, running the full width of the image, completely clear of objects so that two fighters can stand and fight on it. Above and behind it: a synthwave neon highway at dusk: a glowing magenta and cyan grid road running into the distance, a huge striped retro sunset sun, chrome palm trees, a neon city skyline with lit towers, a parked neon light-cycle and a pizza delivery scooter at the edges. The left and right ends of the panorama are both interesting, with the most important landmark near the centre. No people or characters anywhere, no animals in the foreground. No text, no letters, no writing on signs, no numbers, no logos, no user interface.
```

### `hangar`

```text
Background stage for a 2D anime arcade fighting game, painted in the style of the hand-drawn stages of King of Fighters XV and BlazBlue: richly detailed painted anime background art, saturated colours, dramatic cinematic lighting, clean ink lines on the props. A wide side-on panorama at eye level, as if standing at the edge of a fighting arena. The bottom fifth of the image is a flat, open floor strip of polished metal deck plating with yellow hazard stripes, running the full width of the image, completely clear of objects so that two fighters can stand and fight on it. Above and behind it: a starfighter hangar deck aboard a space station: sleek white and blue starfighters parked under gantries on both sides, a giant open bay window showing a purple and gold nebula and a ringed planet, warning stripes, floodlights, drifting steam. The left and right ends of the panorama are both interesting, with the most important landmark near the centre. No people or characters anywhere, no animals in the foreground. No text, no letters, no writing on signs, no numbers, no logos, no user interface.
```

### `deepwood`

```text
Background stage for a 2D anime arcade fighting game, painted in the style of the hand-drawn stages of King of Fighters XV and BlazBlue: richly detailed painted anime background art, saturated colours, dramatic cinematic lighting, clean ink lines on the props. A wide side-on panorama at eye level, as if standing at the edge of a fighting arena. The bottom fifth of the image is a flat, open floor strip of mossy flagstones and roots, running the full width of the image, completely clear of objects so that two fighters can stand and fight on it. Above and behind it: an enchanted night forest of giant ancient oaks hung with hundreds of glowing paper lanterns and fireflies, mossy stone ruins, a winding root bridge, soft blue mist between the trees, glowing mushrooms. The left and right ends of the panorama are both interesting, with the most important landmark near the centre. No people or characters anywhere, no animals in the foreground. No text, no letters, no writing on signs, no numbers, no logos, no user interface.
```

### `crypt`

```text
Background stage for a 2D anime arcade fighting game, painted in the style of the hand-drawn stages of King of Fighters XV and BlazBlue: richly detailed painted anime background art, saturated colours, dramatic cinematic lighting, clean ink lines on the props. A wide side-on panorama at eye level, as if standing at the edge of a fighting arena. The bottom fifth of the image is a flat, open floor strip of cracked dungeon flagstones, running the full width of the image, completely clear of objects so that two fighters can stand and fight on it. Above and behind it: a vast torch-lit dungeon crypt hall: stone pillars, iron braziers with green and orange fire, stacked treasure chests, a skeleton-carved archway, hanging chains, a glowing rune door in the distance. The left and right ends of the panorama are both interesting, with the most important landmark near the centre. No people or characters anywhere, no animals in the foreground. No text, no letters, no writing on signs, no numbers, no logos, no user interface.
```

### `castle`

```text
Background stage for a 2D anime arcade fighting game, painted in the style of the hand-drawn stages of King of Fighters XV and BlazBlue: richly detailed painted anime background art, saturated colours, dramatic cinematic lighting, clean ink lines on the props. A wide side-on panorama at eye level, as if standing at the edge of a fighting arena. The bottom fifth of the image is a flat, open floor strip of worn cobblestones, running the full width of the image, completely clear of objects so that two fighters can stand and fight on it. Above and behind it: a fantasy castle courtyard at golden sunset: high stone walls with red and gold banners, a crown emblem on a gate, cannons on the battlements, a tiny crowd of cheering villagers far in the distance on the walls, distant mountains. The left and right ends of the panorama are both interesting, with the most important landmark near the centre. No characters in the foreground, no animals in the foreground. No text, no letters, no writing on signs, no numbers, no logos, no user interface.
```

### `arcade`

```text
Background stage for a 2D anime arcade fighting game, painted in the style of the hand-drawn stages of King of Fighters XV and BlazBlue: richly detailed painted anime background art, saturated colours, dramatic cinematic lighting, clean ink lines on the props. A wide side-on panorama at eye level, as if standing at the edge of a fighting arena. The bottom fifth of the image is a flat, open floor strip of starry patterned arcade carpet, running the full width of the image, completely clear of objects so that two fighters can stand and fight on it. Above and behind it: the inside of a 1984 video game arcade at night: rows of glowing arcade cabinets with colourful screens and pinball machines along the back wall, a neon-lit change booth, a glowing ceiling with neon tubes, a token machine. The left and right ends of the panorama are both interesting, with the most important landmark near the centre. No people or characters anywhere, no animals in the foreground. No text, no letters, no writing on signs, no numbers, no logos, no user interface.
```

### `harbor`

```text
Background stage for a 2D anime arcade fighting game, painted in the style of the hand-drawn stages of King of Fighters XV and BlazBlue: richly detailed painted anime background art, saturated colours, dramatic cinematic lighting, clean ink lines on the props. A wide side-on panorama at eye level, as if standing at the edge of a fighting arena. The bottom fifth of the image is a flat, open floor strip of wooden dock planks, running the full width of the image, completely clear of objects so that two fighters can stand and fight on it. Above and behind it: a sunny pirate harbor: a huge pirate galleon with patched sails moored at a wooden pier, a giant kraken tentacle curling out of the sea in the distance, construction cranes and crates on the docks, seagulls in the sky, a lighthouse. The left and right ends of the panorama are both interesting, with the most important landmark near the centre. No people or characters anywhere, no animals in the foreground. No text, no letters, no writing on signs, no numbers, no logos, no user interface.
```

### `candy`

```text
Background stage for a 2D anime arcade fighting game, painted in the style of the hand-drawn stages of King of Fighters XV and BlazBlue: richly detailed painted anime background art, saturated colours, dramatic cinematic lighting, clean ink lines on the props. A wide side-on panorama at eye level, as if standing at the edge of a fighting arena. The bottom fifth of the image is a flat, open floor strip of snowy candy-brick paving, running the full width of the image, completely clear of objects so that two fighters can stand and fight on it. Above and behind it: a gingerbread candy kingdom in the snow: gingerbread houses with icing roofs, giant candy canes, gumdrop trees, a frosted sugar castle on a hill, falling snow, Christmas lights strung across the scene. The left and right ends of the panorama are both interesting, with the most important landmark near the centre. No people or characters anywhere, no animals in the foreground. No text, no letters, no writing on signs, no numbers, no logos, no user interface.
```

### `village`

```text
Background stage for a 2D anime arcade fighting game, painted in the style of the hand-drawn stages of King of Fighters XV and BlazBlue: richly detailed painted anime background art, saturated colours, dramatic cinematic lighting, clean ink lines on the props. A wide side-on panorama at eye level, as if standing at the edge of a fighting arena. The bottom fifth of the image is a flat, open floor strip of a sunlit cobblestone square, running the full width of the image, completely clear of objects so that two fighters can stand and fight on it. Above and behind it: a cozy fantasy village square on a spring morning: a timber-framed inn with a hanging kettle-shaped sign without any writing, flower shop stalls, a stone well, bunting strung between houses, cherry blossom trees, green hills and a windmill behind. The left and right ends of the panorama are both interesting, with the most important landmark near the centre. No people or characters anywhere, no animals in the foreground. No text, no letters, no writing on signs, no numbers, no logos, no user interface.
```

### `library`

```text
Background stage for a 2D anime arcade fighting game, painted in the style of the hand-drawn stages of King of Fighters XV and BlazBlue: richly detailed painted anime background art, saturated colours, dramatic cinematic lighting, clean ink lines on the props. A wide side-on panorama at eye level, as if standing at the edge of a fighting arena. The bottom fifth of the image is a flat, open floor strip of polished wooden parquet floor with a long rug, running the full width of the image, completely clear of objects so that two fighters can stand and fight on it. Above and behind it: an enormous magical library and museum: towering curved bookshelves several storeys high, floating open books with glowing pages, spiral staircases, a giant round stained-glass window, a museum gallery with a dinosaur skeleton, golden dust in the light. The left and right ends of the panorama are both interesting, with the most important landmark near the centre. No people or characters anywhere, no animals in the foreground. No text, no letters, no writing on signs, no numbers, no logos, no user interface.
```

### `roost`

```text
Background stage for a 2D anime arcade fighting game, painted in the style of the hand-drawn stages of King of Fighters XV and BlazBlue: richly detailed painted anime background art, saturated colours, dramatic cinematic lighting, clean ink lines on the props. A wide side-on panorama at eye level, as if standing at the edge of a fighting arena. The bottom fifth of the image is a flat, open floor strip of a dark basalt rock ledge, running the full width of the image, completely clear of objects so that two fighters can stand and fight on it. Above and behind it: a volcanic dragon roost on a mountain peak: rivers of glowing lava far below, a giant sleeping dragon curled around a hoard of gold coins in the far background, crystal spires, ash and embers drifting in a red-orange sky. The left and right ends of the panorama are both interesting, with the most important landmark near the centre. No people or characters in the foreground. No text, no letters, no writing on signs, no numbers, no logos, no user interface.
```

### `void`

```text
Background stage for a 2D anime arcade fighting game, painted in the style of the hand-drawn stages of King of Fighters XV and BlazBlue: richly detailed painted anime background art, saturated colours, dramatic cinematic lighting, clean ink lines on the props. A wide side-on panorama at eye level, as if standing at the edge of a fighting arena. The bottom fifth of the image is a flat, open floor strip of flat grey checkerboard tiles with glowing white grid edges, running the full width of the image, completely clear of objects so that two fighters can stand and fight on it. Above and behind it: the end of all game worlds, a grey unfinished placeholder void made of a grey-and-white checkerboard missing-texture grid stretching to the horizon, floating broken fragments of many different game worlds drifting in the air (a castle tower, a starfighter, a lantern-hung tree, an arcade cabinet, a giant candy cane, a pirate ship mast), white wireframe outlines, a cracked white sky with rainbow glitch light pouring through the cracks. The left and right ends of the panorama are both interesting, with the most important landmark near the centre. No people or characters anywhere. No text, no letters, no writing on signs, no numbers, no logos, no user interface.
```
