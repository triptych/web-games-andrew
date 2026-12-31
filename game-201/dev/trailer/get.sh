#!/bin/sh
# Download the trailer's raw pieces listed in urls.txt into raw/ (skips what is there).
cd "$(dirname "$0")" && mkdir -p raw
while read -r n u; do [ -n "$n" ] && [ ! -s "raw/$n" ] && echo "$n $u"; done < urls.txt |
  xargs -r -P 6 -L 1 sh -c 'curl -sSf -o "raw/$0" "$1" && echo "got $0"'
