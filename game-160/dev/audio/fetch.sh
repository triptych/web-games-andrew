#!/bin/bash
# Download every clip listed in urls.txt ("name url" per line) into raw/, skipping ones already there.
# The ElevenLabs links are signed and expire after a few hours: fetch right after generating.
cd "$(dirname "$0")"; mkdir -p raw
while read -r name url; do [ -z "$name" ] && continue; [ -f "raw/$name.mp3" ] || curl -sf -o "raw/$name.mp3" "$url" || echo "FAILED $name"; done < urls.txt
