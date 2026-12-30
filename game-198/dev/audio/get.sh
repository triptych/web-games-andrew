#!/bin/bash
# get.sh: download ElevenLabs results into raw/. Reads "name session generation signature expires" lines; the links are
# https://elevenlabsusercontent.com/database/workspace/$WS/content_generation/<session>/<generation>/content.mp3
WS=${WS:?set WS to the workspace id in the links}
cd "$(dirname "$0")/raw" && xargs -P 8 -L 1 sh -c 'curl -sSf --retry 2 -o "$0.mp3" "https://elevenlabsusercontent.com/database/workspace/'"$WS"'/content_generation/$1/$2/content.mp3?Expires=$4&KeyName=assets-cdn-key-1&Signature=$3" && echo "ok $0" || echo "FAILED $0"'
