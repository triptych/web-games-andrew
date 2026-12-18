#!/bin/bash
# Downloads every "name url" line of dev/audio/urls.txt into dev/audio/raw/<name>.mp3.  Run from game-181/.
# The signed ElevenLabs links expire about a day after generation.
set -e; mkdir -p dev/audio/raw
while read n u; do [ -n "$n" ] && curl -sS -o dev/audio/raw/$n.mp3 -w "$n %{http_code}\n" "$u"; done < dev/audio/urls.txt
