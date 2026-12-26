# Ink Against the Void: the sounds

Made with fal: music with `fal-ai/elevenlabs/music`, effects with `fal-ai/elevenlabs/sound-effects/v2`, voices with `fal-ai/elevenlabs/tts/eleven-v3`.

- `prompts.json`: every request, including shorter music orders that were replaced by two-minute ones.
- `process.sh RAW_DIR`: trims, levels and shrinks them into `audio/*.mp3`.

`js/audio.js` loads a file when it is first needed. The plucked notes of the Flow are made in code, so they are always in tune with the chain.
