#!/bin/sh
# Raw greetings → audio/voice:  sh dev/audio/voice.sh RAWDIR. Pip gets a little robot in the throat.
O="$(dirname "$0")/../../audio/voice"; mkdir -p "$O"
for f in "$1"/*.mp3; do n=$(basename "$f" .mp3); X=""; case $n in pip_*) X="asetrate=44100*1.14,aresample=44100,chorus=0.7:0.8:18|24:0.35|0.3:0.4|0.5:2|1.4,";; esac
    ffmpeg -v error -y -i "$f" -af "silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,${X}loudnorm=I=-17:TP=-2,aresample=44100" -ac 1 -b:a 64k "$O/$n.mp3" &
done; wait
