#!/usr/bin/env bash
# Hearthbloom: turn the raw ElevenLabs downloads into the files in dev/media/.
#   bash game-180/dev/audio/process.sh path/to/raw
# raw/ holds music-*.mp3, sfx-*.mp3 and voice-<id>.mp3 (one take per villager: "hello [long pause] thanks").
# Everything is mono at 32 kHz: the game is small speakers and a single file, and these are tiny.
set -e
R=${1:?raw folder}
M="$(cd "$(dirname "$0")/.." && pwd)/media"
mkdir -p "$M"
# music: 40 kbps, a short fade in and a fade out at the loop seam
for n in village explore; do
  ffmpeg -loglevel error -y -i "$R/music-$n.mp3" -af "afade=t=in:d=0.4,afade=t=out:st=57.5:d=2.5" -ac 1 -ar 32000 -b:a 40k "$M/music-$n.mp3"
done
# effects: trim the silence at both ends, 56 kbps
TRIM="silenceremove=start_periods=1:start_threshold=-42dB,areverse,silenceremove=start_periods=1:start_threshold=-42dB,areverse"
for n in pickup blip bonk morning fanfare chest befriend bloom hurt nap page coin; do
  ffmpeg -loglevel error -y -i "$R/sfx-$n.mp3" -af "$TRIM" -ac 1 -ar 32000 -b:a 56k "$M/sfx-$n.mp3"
done
# the footstep is too quiet for the trim (it cut it to 70 ms): keep it whole
ffmpeg -loglevel error -y -i "$R/sfx-step.mp3" -ac 1 -ar 32000 -b:a 56k "$M/sfx-step.mp3"
# voices: cut each take at the word timings ElevenLabs reported (seconds: end of the hello, start of the thanks)
cut() { # id helloEnd thanksStart
  ffmpeg -loglevel error -y -i "$R/voice-$1.mp3" -t "$2" -af "afade=t=out:st=$(echo "$2 - 0.06" | bc):d=0.06" -ac 1 -ar 32000 -b:a 48k "$M/voice-$1-hello.mp3"
  ffmpeg -loglevel error -y -ss "$3" -i "$R/voice-$1.mp3" -af "afade=t=in:d=0.02,areverse,silenceremove=start_periods=1:start_threshold=-42dB,areverse" -ac 1 -ar 32000 -b:a 48k "$M/voice-$1-thanks.mp3"
}
cut pip 3.0 4.25;     cut lumi 4.1 4.95;    cut bramble 3.7 4.6;  cut mochi 3.25 4.5
cut toby 4.1 4.8;     cut juniper 3.15 4.85; cut pebble 3.65 5.5; cut sable 3.55 4.55
cut elodie 4.5 5.5
# pictures: lossless WebP, pixel for pixel (never resize the art)
for p in "$R"/por-*.png "$R"/title.png "$R"/worldmap.png; do
  [ -f "$p" ] && python3 -c "import sys; from PIL import Image; Image.open(sys.argv[1]).save(sys.argv[2], 'WEBP', lossless=True, quality=100, method=6)" "$p" "$M/$(basename "${p%.png}").webp"
done
echo "done: $(ls "$M" | wc -l) files in $M"
