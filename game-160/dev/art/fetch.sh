#!/bin/bash
# Download every image listed in urls.txt ("name url" per line) into raw/, skipping ones already there.
cd "$(dirname "$0")"; mkdir -p raw
while read -r name url; do [ -z "$name" ] && continue; [ -f "raw/$name.png" ] || curl -sf -o "raw/$name.png" "$url" || echo "FAILED $name"; done < urls.txt
