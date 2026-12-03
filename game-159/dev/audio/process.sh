#!/bin/bash
# Re-encodes dev/audio/raw/*.mp3 (ElevenLabs originals) into assets/audio/ and splits the announcer take
# at the word timestamps ElevenLabs returned. Run from game-159/.
set -e
R=dev/audio/raw; O=assets/audio; mkdir -p $O
for f in $R/music-*.mp3; do ffmpeg -loglevel error -y -i $f -ac 2 -b:a 112k $O/$(basename $f); done
for f in $R/sfx-*.mp3; do ffmpeg -loglevel error -y -i $f -ac 1 -b:a 80k -af "loudnorm=I=-18:TP=-2,silenceremove=start_periods=1:start_threshold=-50dB" $O/$(basename $f); done
cut() { ffmpeg -loglevel error -y -ss $2 -to $3 -i $R/voice-take.mp3 -ac 1 -b:a 80k -af "afade=t=in:d=0.01,afade=t=out:st=$(awk "BEGIN{printf \"%.2f\", $3-$2-0.08}"):d=0.08" $O/voice-$1.mp3; }
cut insertcoin 0.40 2.40
cut getready 3.30 5.90
cut waveclear 7.00 8.30
cut boss 8.80 10.30
cut gameover 11.30 13.30
cut highscore 13.55 15.20
cut perfect 16.45 17.20
cut tower 18.00 19.24
