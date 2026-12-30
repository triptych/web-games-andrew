#!/bin/bash
# get.sh: read "name url" lines on stdin and download each to raw/<name>.png, eight at a time.
cd "$(dirname "$0")/raw" && xargs -P 8 -L 1 sh -c 'curl -sSf --retry 2 -o "$0.png" "$1" && echo "ok $0"'
