#!/bin/sh
# Encode the ElevenLabs music (dev/audio/gen/*.mp3, not in git) into audio/*.mp3: loudness-matched,
# 80 kbps stereo, a short fade in and out so the loop seam is soft.  sh game-154/dev/audio/process.sh
cd "$(dirname "$0")"
for f in attic story; do
    d=$(ffprobe -v error -show_entries format=duration -of csv=p=0 gen/$f.mp3)
    st=$(echo "$d - 1.5" | bc)
    ffmpeg -y -hide_banner -loglevel error -i gen/$f.mp3 \
        -af "loudnorm=I=-18:TP=-1.5:LRA=11,afade=t=in:d=0.3,afade=t=out:st=$st:d=1.5" \
        -ac 2 -ar 44100 -b:a 80k ../../audio/music-$f.mp3
done
ls -la ../../audio
