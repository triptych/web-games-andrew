#!/bin/bash
# Shrink the raw Meshy GLBs (300k–1M triangles, 2K textures) to game size: ~12k triangles, 512 px JPEG.
# Usage: dev/meshy/shrink.sh [name ...]   (from game-159/; all models when no names given)
cd "$(dirname "$0")/../.."
G="npx -y @gltf-transform/cli@4.5.1"
names="$@"; [ -z "$names" ] && names=$(ls dev/meshy/raw/*.glb | xargs -n1 basename | sed 's/\.glb$//')
mkdir -p assets/models /tmp/mp-shrink
for k in $names; do
  src=dev/meshy/raw/$k.glb; t=/tmp/mp-shrink/$k
  tris=$($G inspect $src 2>/dev/null | sed 's/\x1b\[[0-9;]*m//g' | grep TRIANGLES | awk -F'│' '{gsub(/[ ,]/,"",$6); print $6}' | head -1)
  ratio=$(node -e "console.log(Math.min(1, ${TARGET:-12000}/${tris:-1000000}).toFixed(4))")
  $G weld $src $t-1.glb >/dev/null 2>&1 &&
  $G simplify $t-1.glb $t-2.glb --ratio $ratio --error 0.02 >/dev/null 2>&1 &&
  $G resize $t-2.glb $t-3.glb --width 512 --height 512 >/dev/null 2>&1 &&
  $G prune $t-3.glb assets/models/$k.glb >/dev/null 2>&1 &&
  echo "$k: $tris tris -> ratio $ratio -> $(stat -c%s assets/models/$k.glb) bytes" || echo "$k FAILED"
done
