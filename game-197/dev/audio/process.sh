#!/bin/bash
# Slice the two announcer takes (fal, elevenlabs/tts/eleven-v4, voice Brian) into clips and give them the band-limited
# crunch of an 80s speech chip.   bash game-197/dev/audio/process.sh <folder with calls.mp3 and names.mp3>
O="$(dirname "$0")/../../audio/voice"
cut() { ffmpeg -v error -y -ss "$2" -to "$3" -i "$SRC" -af "highpass=f=260,lowpass=f=4600,acompressor=threshold=-20dB:ratio=5:makeup=4,acrusher=bits=8:mode=log:mix=0.35:samples=2,afade=t=in:d=0.01,areverse,afade=t=in:d=0.05,areverse,loudnorm=I=-15:TP=-1.5" -ar 22050 -ac 1 -b:a 40k "$O/$1.mp3" </dev/null; }
SRC="$1/calls.mp3"
cut nice 0.18 1.14; cut super 1.9 3.08; cut jackpot 3.9 4.72; cut superjackpot 5.34 6.56; cut multiball 7.24 8.24; cut skill 8.94 9.84; cut extraball 10.54 11.45; cut saved 12.18 13.28
cut again 13.98 14.8; cut tilt 15.6 16.12; cut wizard 16.86 17.52; cut mission 18.3 19.36; cut lastcall 20.14 21.02; cut cleared 21.66 22.82; cut match 23.58 24.2; cut over 24.94 26.05
SRC="$1/names.mp3"
cut sunny 0.34 1.36; cut camp 2.46 4.32; cut koi 5.18 6.16; cut rink 7.02 8.16; cut snow 8.98 10.48; cut deep 11.3 12.8; cut tea 13.46 14.94; cut moon 15.8 16.56; cut dragon 17.5 18.62; cut lucky 19.5 20.56
# Toy voices and ball sounds (fal, elevenlabs/sound-effects/v3; prompts in dev/audio/sfx.json): bash process.sh <vo folder> <sfx folder>
if [ -n "$2" ]; then O2="$(dirname "$0")/../../audio/sfx"; mkdir -p "$O2"; for f in "$2"/*.mp3; do b=$(basename "$f"); if [ "$b" = roll.mp3 ]; then ffmpeg -v error -y -i "$f" -af "loudnorm=I=-20:TP=-2" -ar 32000 -ac 1 -b:a 56k "$O2/$b" </dev/null; else ffmpeg -v error -y -i "$f" -af "silenceremove=start_periods=1:start_threshold=-45dB,loudnorm=I=-17:TP=-1.5" -ar 32000 -ac 1 -b:a 56k "$O2/$b" </dev/null; fi; done; fi
