#!/bin/sh
# Fetch the raw paintings and sounds: sh dev/art/fetch.sh urls.txt RAWDIR   (each line: name.ext url)
while read -r n u; do [ -n "$n" ] && [ ! -s "$2/$n" ] && curl -sSf --retry 3 -o "$2/$n" "$u" && echo "$n"; done < "$1"
