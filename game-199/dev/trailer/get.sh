#!/bin/sh
# Downloads the raw trailer pieces into raw/ (git-ignored): name and URL per line in urls.txt. fal links may expire.
cd "$(dirname "$0")" && mkdir -p raw && while read -r n u; do [ -n "$u" ] && [ ! -s "raw/$n" ] && curl -sfo "raw/$n" "$u"; done < urls.txt; ls raw
