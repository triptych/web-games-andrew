# Art and music for 1.2.0

Made with fal on 2026-12-23: eight images with `google/nano-banana-3/edit` (about $0.71, as the model reported) and one
track with `elevenlabs/music/v2.5` (64 seconds at $0.60 a minute, about $0.64). **About $1.35 in all.** The references
were the game's own art. The 1.0 art was made with OpenAI ImageGen.

[export.py](export.py) cuts the figures out of their magenta background, packs them and writes
[atlas.js](../../js/view/atlas.js). It needs numpy, scipy and Pillow. The raw PNGs are too big for the repository, so
put new ones under the names below in a folder of their own:

```
python3 -I game-178/dev/art/export.py path/to/raw
```

Check a changed walk in [walkstrip.html](../walkstrip.html), which draws eight moments of both walks side by side.

## Prompts

### Walk cycle, not used · $0.194

The model drew the same half step twice, so the walk is a jointed puppet instead (js/view/walk.js). `google/nano-banana-3/edit`, aspect_ratio 16:9, resolution 2K, thinking_level high.

> Make a walk-cycle animation sheet of this same young witch, for a 2D game. Keep exactly the same face, auburn braids, teal witch hat with sunflower and gold ribbon, cream blouse, teal dress with gold leaf embroidery, cream apron, brown lace-up boots, chibi proportions, clean dark outlines and soft painted cel shading. Exactly 8 separate full-body figures in an even grid of 4 columns by 2 rows, all the same size, every one in pure side profile walking to the RIGHT, wide empty space around each. Read left to right, top row then bottom row, they are 8 consecutive frames of one relaxed walk cycle, and the boots must clearly roll from heel to toe: (1) CONTACT: near leg reaches forward, knee straight, landing on the HEEL with the toe of the boot pointing up; far leg stretched behind, up on its TOES with the heel high off the ground. (2) DOWN: near boot now flat, near knee bent, body lowest; far boot just leaving the ground, its toe pointing down. (3) PASSING: near leg straight and upright under the body, boot flat; far knee bent, far boot lifted beside the near shin. (4) UP: near heel starting to rise, body highest; far leg swinging forward, far boot in the air. (5) CONTACT with the legs swapped: far leg reaches forward landing on its HEEL, toe up; near leg stretched behind on its TOES, heel high. (6) DOWN, swapped. (7) PASSING, swapped: far leg upright, near knee bent with the near boot lifted. (8) UP, swapped. The arms swing opposite to the legs, hands empty. Skirt and braids sway a little. Head, hat and body stay identical in every frame. Background: one plain flat solid magenta (#ff00ff), no ground, no shadows, no grid lines, no text, no numbers.

### linnea-poses.png · $0.108

Becomes art/linnea.webp. `google/nano-banana-3/edit`, aspect_ratio 16:9, resolution 2K, thinking_level high.

> The reference shows a witch character from a cosy 2D game. Design her best friend, a different girl of the same age, in exactly the same art style: same chibi proportions and height, same big warm eyes, clean dark outlines and soft painted cel shading. The friend is a cheerful forest messenger dressed all in BLUE: a cornflower-blue knee-length dress with a high round collar and long sleeves, embroidered with small white twinflowers at the hem, a short hooded sky-blue capelet tied with a silver bow, navy tights, dark navy lace-up ankle boots, a small brown satchel. Short wavy black bob hair with one small white flower tucked in it, warm brown skin, freckles. No hat. Modest and practical clothing. Make a sprite sheet of exactly 8 separate full-body figures of this one same friend, in an even grid of 4 columns by 2 rows, all at the same scale, wide empty space around each. Row 1: (1) standing facing us, waving hello with one hand, big smile; (2) standing relaxed facing us, hands folded in front, gentle smile; (3) standing and playing a small wooden lute, eyes closed, happy; (4) standing three-quarter view facing LEFT, pointing up at the sky with one hand in wonder. Row 2: (5) sitting cross-legged on the ground facing three-quarter LEFT, sipping from a white teacup, saucer in the other hand; (6) sitting on the ground facing three-quarter LEFT, holding a slice of berry pie, laughing; (7) sitting on the ground weaving a daisy chain, looking down at it; (8) standing three-quarter view facing LEFT, both hands holding out a letter with a blue wax seal. Background: one plain flat solid magenta (#ff00ff), no ground, no shadows, no grid lines, no text, no numbers.

### mira-poses2.png · $0.092

Becomes art/mira2.webp. `google/nano-banana-3/edit`, aspect_ratio 16:9, resolution 2K, thinking_level high.

> Make a second sprite sheet of this same young witch for a cosy 2D game, doing new activities. Keep exactly the same face, auburn braids, teal witch hat with sunflower and gold ribbon, cream blouse, teal dress with gold leaf embroidery, cream apron, brown lace-up boots, chibi proportions, clean dark outlines and soft painted cel shading as the reference. Exactly 8 separate full-body figures in an even grid of 4 columns by 2 rows, all at the same scale, wide empty space around each, nothing touching its neighbour. Row 1: (1) standing facing three-quarter RIGHT, holding a wooden fishing rod with its line hanging down, a small red float at the end; (2) standing facing three-quarter RIGHT and painting on a small canvas on a wooden easel, brush in hand, the canvas shows a little cottage; (3) standing facing us, proudly holding up a round glass flask of softly glowing green potion with bubbles; (4) standing facing three-quarter RIGHT, looking up through a small brass telescope held with both hands. Row 2: (5) sitting on the ground facing three-quarter RIGHT, holding a slice of berry pie on a plate, laughing; (6) standing facing three-quarter RIGHT, playing a wooden flute, eyes closed; (7) standing on tiptoe, reaching up with one hand holding a red apple, a basket of apples on the other arm; (8) sitting cross-legged on the ground, writing a letter with a quill on a small wooden lap board. Background: one plain flat solid magenta (#ff00ff), no ground, no shadows, no grid lines, no text, no numbers.

### items2.png · $0.059

Becomes art/items2.webp. `google/nano-banana-3/edit`, aspect_ratio 1:1, resolution 1K, thinking_level medium.

> The reference is an icon sheet from a cosy 2D game. Make a second icon sheet in exactly the same style: thick dark brown outlines, rich painted shading, warm highlights, chunky simple shapes readable at a small size. Exactly 16 separate icons in an even grid of 4 columns by 4 rows, each centred in its cell with empty space all round, nothing touching its neighbour. Row 1: (1) a wooden fishing rod with a small silver-blue fish; (2) a wooden painter's palette with bright paints and a brush; (3) a round glass potion flask with glowing green liquid and a cork; (4) a brass telescope on a tiny tripod. Row 2: (5) a round white teapot with green leaves beside two small teacups; (6) a wicker picnic basket with a red and white checked cloth and a slice of pie; (7) a wooden lute crossed with a wooden flute; (8) a cream envelope with a blue wax seal and a small blue flower. Row 3: (9) a wicker basket full of red apples; (10) a clay pot of bluebell flowers; (11) a hanging wind chime with blue glass drops and little silver bells; (12) a hanging lantern with blue glass and a warm glow. Row 4: (13) a glossy blue heart; (14) a round blue patchwork cushion; (15) a small blue wooden birdhouse with a robin; (16) a bunch of three golden bells tied with a green moss ribbon. Background: one plain flat solid magenta (#ff00ff), no shadows, no grid lines, no text, no numbers.

### rig-linnea.png · $0.050

Becomes art/walk-linnea.webp. `google/nano-banana-3/edit`, aspect_ratio 1:1, resolution 1K, thinking_level medium.

> The first image is a cut-out puppet sheet of a witch for a walking animation: on the left her body in side profile facing RIGHT with NO arms and NO legs, top right one single arm, bottom right one single lower leg with its boot. Make the same kind of puppet sheet, with exactly the same layout, positions and sizes, for the girl in blue from the second image: short wavy black bob hair with a small white flower, warm brown skin, freckles, cornflower-blue dress with small white twinflowers at the hem, sky-blue capelet with silver bow, small brown satchel. LEFT: her head, body and skirt in pure side profile facing RIGHT, the capelet lying flat over the shoulder, NO arms, NO hands, NO legs, NO feet: the picture ends at the skirt's hem. The body with skirt is about as tall as the witch's. TOP RIGHT: one separate arm hanging straight down, relaxed, in a blue sleeve with a small brown hand, seen from the side. BOTTOM RIGHT: one separate lower leg, in side profile, standing upright with the toe pointing RIGHT: a navy tights shin cut off straight at the top, and a dark navy lace-up ankle boot flat on the ground. Same clean dark outlines and soft painted cel shading. Background: one plain flat solid magenta (#ff00ff), no shadows, no text.

### room-night.png · $0.066

Becomes art/room-night.webp. `google/nano-banana-3/edit`, aspect_ratio 16:9, resolution 2K, thinking_level medium.

> Repaint this exact same cottage room at NIGHT. Keep the composition, camera, every object, every outline and every position pixel-for-pixel identical; only the lighting changes. The round window now shows a deep blue starry night sky with a crescent moon over dark forest silhouettes. No sunlight anywhere: remove the sunlit patches from the floor, and lay soft blue moonlight there instead. The room is dim and cosy in deep blue-violet shadow, lit warmly by the fireplace, the lanterns and the string lights. Same painted storybook style. No people, no animals, no text.

### forest-night.png · $0.066

Becomes art/forest-night.webp. `google/nano-banana-3/edit`, aspect_ratio 16:9, resolution 2K, thinking_level medium.

> Repaint this exact same forest cottage scene at NIGHT. Keep the composition, camera, every object, every plant, every outline and every position pixel-for-pixel identical; only the lighting changes. Deep blue moonlit night: no sunbeams, the sky between the leaves is dark blue with stars, the grass and trees are in cool blue-green moonlight but still clearly readable, not black. The cottage windows and the lanterns beside the door glow warm gold and spill soft light on the steps, path and flowers. The brook glitters with moonlight. Same painted storybook style. No people, no animals, no text.

### props.png · $0.078

Becomes art/props.webp. `google/nano-banana-3/edit`, aspect_ratio 16:9, resolution 1K, thinking_level medium.

> Four separate ground props for the cosy 2D storybook game in the references, in the same painted style with dark outlines. Even grid of 2 columns by 2 rows, each centred in its cell with wide empty space round it, nothing touching its neighbour, all seen from the front at a slightly raised angle like the lawn in the forest picture, each much wider than tall. (1) a small oval woodland pond of clear blue-green water ringed with mossy stones, tufts of grass, two lily pads; (2) a red and white checked picnic blanket spread flat on the ground with a wicker basket, a jar of jam and a loaf in its middle; (3) a low round wooden tea table with a white teapot with green leaves, a plate of biscuits and a small vase with bluebells; (4) a dark blue blanket with little embroidered gold stars spread flat on the ground, with an open star chart and a small lit candle lantern. Background: one plain flat solid magenta (#ff00ff), no cast shadows, no people, no animals, no text.

### Music · $0.64 (list price)

Becomes audio/cottage.mp3. `elevenlabs/music/v2.5`, music_length_ms 64000, force_instrumental True, output_format mp3_44100_96.

> Gentle, cosy instrumental background music for a woodland cottage life game. Soft fingerpicked acoustic guitar and small lute, warm wooden flute melody, light celesta and small bells, a little upright bass. Unhurried 76 BPM waltz feel in G major, sunny, homely, calm and a touch magical. Steady quiet dynamics from first bar to last with no big intro, no drums, no build-up and no ending flourish, so it can loop.
