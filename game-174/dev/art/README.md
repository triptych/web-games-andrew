# Lowlight Courier — art

The pictures are ElevenLabs images: the title key art and Ivy's radio portrait with Nano Banana 2.1
(`gemini-nano-banana-2.1`), her worried and captive looks edited from that portrait with `gemini-3-pro-image` so she
stays the same person. [export.py](export.py) crops and writes them as WebP to `art/` (Pillow). Everything on the road
is not art at all: it is triangles drawn by [js/view/raster.js](../../js/view/raster.js) every frame.

| File | Model | Prompt (start) |
|---|---|---|
| `ivy-192/384.webp` | gemini-nano-banana-2.1 | Moody lo-fi illustrated portrait, grainy film texture, muted teal and warm amber palette, soft painterly anime-influenced style like a lo-fi radio cover. A cute young wom… |
| `title-960/1600.webp` | gemini-nano-banana-2.1 | Moody lo-fi illustrated key art, grainy film texture, muted teal and warm amber palette, painterly, like a lo-fi album cover. A lone boxy armoured old station wagon with … |
| `ivy-worried-192/384.webp` | gemini-3-pro-image (edit of i-ivy) | Same woman, same art style, same radio room, same framing. Change only her expression and the light: she looks worried and tired, brow drawn, lips pressed, holding the he… |
| `ivy-captive-192/384.webp` | gemini-3-pro-image (edit of i-ivy) | Same woman, same art style and framing, but she is now held captive inside a cold machine city: the warm radio room is replaced by dark server racks and cables, cold cyan… |

The full prompts are in [prompts.json](prompts.json).

For the launcher: the app icon and Ivy's Pocket Garden avatar were painted with fal (`fal-ai/nano-banana-2`, prompts in
`dev/game-icons.json` and `game-174/avatar/avatar.json`), and her Lounge sprite with ElevenLabs `recraft-v4.1-flash` on
magenta (see docs/generic/avatars.md).
