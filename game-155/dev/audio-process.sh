#!/bin/sh
# audio-process.sh RAW: encode the ElevenLabs downloads (music-*.mp3, sfx-*.mp3) into audio/ (needs ffmpeg).
# Music: 80 kbps stereo, a 1.2 s fade-out at the end so the loop seam is soft. Effects: loudness-normalised, 96 kbps mono.
set -e
RAW="$1"; OUT="$(dirname "$0")/../audio"; mkdir -p "$OUT"
for f in "$RAW"/music-*.mp3; do
  n=$(basename "$f" .mp3); d=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$f")
  ffmpeg -y -loglevel error -i "$f" -af "loudnorm=I=-18:TP=-2,afade=t=in:d=0.4,afade=t=out:st=$(echo "$d - 1.2" | bc):d=1.2" -b:a 80k -ac 2 "$OUT/$n.mp3"
done
for f in "$RAW"/sfx-*.mp3; do
  n=$(basename "$f" .mp3)
  ffmpeg -y -loglevel error -i "$f" -af "silenceremove=start_periods=1:start_threshold=-50dB,loudnorm=I=-16:TP=-1.5" -b:a 96k -ac 1 "$OUT/$n.mp3"
done
ls -l "$OUT"
