# Butterbog sound

## Voices: ElevenLabs

54 lines by 12 characters, made with ElevenLabs voice design (`eleven_ttv_v4`): each character got their own designed voice, and the design text *was* their script, so one generation gave the voice and every line. The descriptions and scripts are in [voices.json](voices.json); the words on screen are in `js/script.js`.

| Who | Voice |
|---|---|
| Granny Grumblecake | warm, crackly West Country grandmother |
| Pip, lookout | squeaky, excitable, British |
| Defenders | gravelly and friendly, northern English |
| Villagers | bright and cheeky, light Irish lilt |
| Lady Glimmerhoof | silky, extremely posh |
| Sir Reginald | plummy, booming baritone |
| Hazel Nightpudding | croaky, sly, Welsh |
| Cindersnooze | very deep, very sleepy |
| Old Gumboot | dry and salty, Cornish |
| Dame Crustina | operatic, French |
| Fizzwick | manic, giggling, Scottish |
| Humbert Deep | low, slow, Yorkshire |

[voices.py](voices.py) cuts the takes into lines at the pauses and levels them: `python3 -I game-188/dev/audio/voices.py RAWDIR`.

## Music and effects: in code

`js/audio.js` plays seven tunes with a small Web Audio band (plucked strings, a reed whistle, bass, brushes, bells) and about forty effects. ElevenLabs music and effects were planned, but its generation service refused every request while the game was being made (error 411 on their side; nothing was charged).

To add recordings later, put MP3s in `audio/music/` and `audio/sfx/` and list the names in `FILES` at the top of `js/audio.js`. Music names: `title village winter raid raid2 boss ending`. Effect names are the `case` labels in `fx()`. A listed file replaces the hand-made sound; an effect that fails to load falls back to it.
