#!/usr/bin/env bash
# raw fal audio -> game-193/audio/*.mp3 (music with a loop-friendly fade, effects trimmed, voices levelled)
#   bash game-193/dev/audio/process.sh RAW_DIR
set -e; RAW="$1"; OUT="$(cd "$(dirname "$0")/../.." && pwd)/audio"; mkdir -p "$OUT"
one() { f="$1"; b="$(basename "$f")"
  case "$b" in
    music-*) d=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$f"); s=$(python3 -c "print($d-1.6)")
      ffmpeg -v error -y -i "$f" -af "loudnorm=I=-19:TP=-2,afade=t=in:d=0.4,afade=t=out:st=$s:d=1.6" -ar 44100 -b:a 80k "$OUT/$b" ;;
    sfx-camp*) ffmpeg -v error -y -i "$f" -b:a 56k "$OUT/$b" ;;
    sfx-*) ffmpeg -v error -y -i "$f" -af "silenceremove=start_periods=1:start_threshold=-50dB,loudnorm=I=-17:TP=-1.5" -ar 44100 -ac 1 -b:a 80k "$OUT/$b" ;;
    vo-*) ffmpeg -v error -y -i "$f" -af "silenceremove=start_periods=1:start_threshold=-50dB,loudnorm=I=-16:TP=-1.5" -ar 44100 -ac 1 -b:a 64k "$OUT/$b" ;;
  esac; }
export -f one; export OUT
ls "$RAW"/{music,sfx,vo}-*.mp3 | xargs -P 4 -I{} bash -c 'one {}'
ls "$OUT" | wc -l
