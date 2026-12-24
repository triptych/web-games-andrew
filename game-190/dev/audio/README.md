# Starfallow: the sounds

Six pieces of music, three ambiences, 25 effects and 22 short voice greetings, all made with fal (about $4). The people do not read their lines aloud: each greets you with a sigh, a laugh or a word when they first speak in a scene.

- `prompts.json`: every request. `urls.txt` and `voice-urls.txt`: the results. Download with `../art/fetch.sh`.
- `loop.py`: turns a take into a seamless loop by fading its tail into its head.
- `process.sh`: levels and shrinks the music and effects. `voice.sh`: the greetings (and Pip's robot throat).

`js/audio.js` fetches each file when it is first needed and plays a small synth sound if one is missing.
