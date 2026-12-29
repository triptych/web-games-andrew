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
# Second takes of the calls, and two lines for each toy (fal, eleven-v4; texts in sfx.json): bash process.sh <vo> <sfx> <vo2>
if [ -n "$3" ]; then
SRC="$3/calls2.mp3"; cut nice2 0 1.3; cut nice3 1.9 3.55; cut super2 4.1 5.45; cut super3 6.06 7.4; cut jackpot2 8 8.9; cut jackpot3 9.55 10.95; cut saved2 11.6 12.8; cut saved3 13.36 14.2; cut mission2 14.85 16.2; cut mission3 16.74 17.95; cut multiball2 18.55 19.6; cut multiball3 20.2 21.85; cut skill2 22.5 23.5; cut skill3 24.12 25.39
# the toys talk through a small speaker, not the chip: name, first line, second line, pitch
toy() { local k=$1 p=$6; for n in 1 2; do local s=$2 e=$3; [ $n = 2 ] && s=$4 && e=$5; ffmpeg -v error -y -ss "$s" -to "$e" -i "$V/$k.mp3" -af "asetrate=44100*$p,aresample=44100,highpass=f=180,lowpass=f=6500,acompressor=threshold=-20dB:ratio=4:makeup=3,afade=t=in:d=0.01,areverse,afade=t=in:d=0.06,areverse,loudnorm=I=-15:TP=-1.5" -ar 24000 -ac 1 -b:a 40k "$O/$k$n.mp3" </dev/null; done; }
V="$3"; toy hen 0 1.1 2.15 3.32 1.12; toy bear 0 1.95 3.12 4.75 0.86; toy frog 0 1.9 2.45 4.99 0.92; toy fox 0 1.2 2 3.71 1.08; toy yeti 0 2.1 3.32 4.52 0.82; toy octopus 0 1.45 2.15 4.83 1.1; toy ghost 0 1.88 2.58 3.71 1.1; toy mouse 0 1.2 1.97 3.2 1.3; toy dragon 0 1.55 2.35 4.68 1.18; toy cat 0 2.25 3.2 4.2 1.04
fi
# The machine's own parts, recorded style (fal, sound-effects v3): trimmed to the hit, so a flipper answers at once. bash process.sh <vo> <sfx> <vo2> <parts>
if [ -n "$4" ]; then O2="$(dirname "$0")/../../audio/sfx"; for f in "$4"/*.mp3; do ffmpeg -v error -y -i "$f" -af "silenceremove=start_periods=1:start_threshold=-32dB,afade=t=in:d=0.001,loudnorm=I=-16:TP=-1" -ar 32000 -ac 1 -b:a 64k "$O2/$(basename "$f")" </dev/null; done; fi
