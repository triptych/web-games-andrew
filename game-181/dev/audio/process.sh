#!/bin/bash
# Re-encodes dev/audio/raw/*.mp3 (the ElevenLabs originals) into assets/audio/{music,sfx}/.  Run from game-181/.
# Music: stereo 96k with short fades so the loop seam doesn't click.  Ambience (amb-*): stereo 80k, untouched
# ends because ElevenLabs made them as seamless loops.  Everything else: mono sfx, leading silence trimmed, loudness-matched.
set -e
R=dev/audio/raw; O=assets/audio; mkdir -p $O/music $O/sfx
for f in $R/music-*.mp3; do
  n=$(basename $f .mp3); n=${n#music-}
  d=$(ffprobe -v error -show_entries format=duration -of csv=p=0 $f)
  ffmpeg -loglevel error -y -i $f -ac 2 -b:a 96k -af "afade=t=in:d=0.6,afade=t=out:st=$(awk "BEGIN{printf \"%.2f\", $d-2}"):d=2" $O/music/$n.mp3
done
for f in $R/amb-*.mp3; do n=$(basename $f .mp3); ffmpeg -loglevel error -y -i $f -ac 2 -b:a 80k -af "loudnorm=I=-20:TP=-2" $O/music/$n.mp3; done
for f in $R/*.mp3; do
  n=$(basename $f .mp3); case $n in music-*|amb-*) continue;; esac
  ffmpeg -loglevel error -y -i $f -ac 1 -b:a 80k -af "silenceremove=start_periods=1:start_threshold=-50dB,loudnorm=I=-18:TP=-2" $O/sfx/$n.mp3
done
