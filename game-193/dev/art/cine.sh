#!/usr/bin/env bash
# the opening cinematic: fal videos cine-N.mp4 -> art/cine/N.webm (VP9) + N.mp4 (H.264, for Safari), stills cine-N.png -> N.webp
#   bash game-193/dev/art/cine.sh RAW_DIR
set -e; RAW="$1"; OUT="$(cd "$(dirname "$0")/../.." && pwd)/art/cine"; mkdir -p "$OUT"
one() { i="$1"
  ffmpeg -v error -y -i "$RAW/cine-$i.mp4" -an -vf "scale=960:-2" -c:v libx264 -preset slow -crf 31 -pix_fmt yuv420p -movflags +faststart "$OUT/$i.mp4"
  ffmpeg -v error -y -i "$RAW/cine-$i.mp4" -an -vf "scale=960:-2" -c:v libvpx-vp9 -b:v 0 -crf 46 -deadline good -cpu-used 4 -row-mt 1 "$OUT/$i.webm"
  ffmpeg -v error -y -i "$RAW/cine-$i.png" -vf "scale=1280:-2" -c:v libwebp -quality 80 "$OUT/$i.webp"; }
export -f one; export RAW OUT
seq 1 9 | xargs -P 4 -I{} bash -c 'one {}'
du -sh "$OUT"
