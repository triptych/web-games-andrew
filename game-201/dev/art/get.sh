#!/bin/sh
# Download the raw fal paintings listed in urls.txt into raw/, eight at a time (skips what is there).
cd "$(dirname "$0")" && mkdir -p raw
while read -r n u; do [ -n "$n" ] && [ ! -s "raw/$n.png" ] && echo "$n $u"; done < urls.txt |
  xargs -r -P 8 -L 1 sh -c 'curl -sSf -o "raw/$0.png" "$1" && echo "got $0"'
