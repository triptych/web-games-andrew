#!/bin/sh
# Raw sounds → game audio:  sh dev/audio/process.sh RAWDIR   (sh dev/art/fetch.sh dev/audio/urls.txt RAWDIR gets them)
# Music and ambience: the end is crossfaded into the beginning, so they loop. Effects: trimmed, levelled, mono.
set -e
R="$1"; O="$(dirname "$0")/../../audio"; mkdir -p "$O/music" "$O/sfx"
L="$(dirname "$0")/loop.py"
for m in title day night romance winter festival; do python3 -I "$L" "$R/m_$m.mp3" "$O/music/$m.mp3" 59.6 3 -18 2 80 & done; wait
for m in day night rain; do python3 -I "$L" "$R/amb_$m.mp3" "$O/music/amb_$m.mp3" 99 1.5 -24 1 64 & done; wait
for f in "$R"/*.mp3; do n=$(basename "$f" .mp3); case $n in m_*|amb_*) continue;; esac
    ffmpeg -v error -y -i "$f" -af "silenceremove=start_periods=1:start_threshold=-48dB,loudnorm=I=-17:TP=-2,aresample=44100,areverse,afade=d=0.06,areverse" -ac 1 -b:a 96k "$O/sfx/$n.mp3" &
done; wait
du -sh "$O"
