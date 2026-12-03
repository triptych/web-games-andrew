#!/bin/bash
# Pack Meshy's rigged characters for the game: weld, quantize (KHR_mesh_quantization, which three.js reads and which keeps
# the skin intact) and prune. About 1 MB -> 450 KB each; the texture is already 512 px from shrink.sh.
# Usage: dev/meshy/pack-rigged.sh [name ...]   (from game-160/; every rigged model in raw/rig/ when no names given)
cd "$(dirname "$0")/../.."
G="npx -y @gltf-transform/cli@4.5.1"
names="$@"; [ -z "$names" ] && names=$(ls dev/meshy/raw/rig/*.glb | xargs -n1 basename | grep -v -- '-' | sed 's/\.glb$//')
mkdir -p /tmp/hz-pack
for k in $names; do
  src=dev/meshy/raw/rig/$k.glb; t=/tmp/hz-pack/$k
  $G weld $src $t-1.glb >/dev/null 2>&1 &&
  $G quantize $t-1.glb $t-2.glb >/dev/null 2>&1 &&
  $G prune $t-2.glb assets/models/$k.glb >/dev/null 2>&1 &&
  echo "$k: $(( $(stat -c%s $src) / 1024 )) KB -> $(( $(stat -c%s assets/models/$k.glb) / 1024 )) KB" || echo "FAILED $k"
done
