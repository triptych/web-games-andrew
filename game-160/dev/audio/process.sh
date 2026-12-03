#!/bin/bash
# Re-encodes dev/audio/raw/*.mp3 (the ElevenLabs originals) into assets/audio/{music,sfx,voice}/.
# Run from game-160/.  Music: stereo 96k, short fades so the loop seam doesn't click.
# Sound effects and voices: mono, loudness-matched, leading silence trimmed.
set -e
R=dev/audio/raw; O=assets/audio; mkdir -p $O/music $O/sfx $O/voice
for f in $R/music-*.mp3; do
  n=$(basename $f .mp3); n=${n#music-}
  d=$(ffprobe -v error -show_entries format=duration -of csv=p=0 $f)
  ffmpeg -loglevel error -y -i $f -ac 2 -b:a 96k -af "afade=t=in:d=0.4,afade=t=out:st=$(awk "BEGIN{printf \"%.2f\", $d-1.5}"):d=1.5" $O/music/$n.mp3
done
for f in $R/sfx-*.mp3; do n=$(basename $f .mp3); ffmpeg -loglevel error -y -i $f -ac 1 -b:a 80k -af "silenceremove=start_periods=1:start_threshold=-50dB,loudnorm=I=-18:TP=-2" $O/sfx/${n#sfx-}.mp3; done
for f in $R/voice-*.mp3; do n=$(basename $f .mp3); ffmpeg -loglevel error -y -i $f -ac 1 -b:a 64k -af "silenceremove=start_periods=1:start_threshold=-50dB,loudnorm=I=-17:TP=-2" $O/voice/${n#voice-}.mp3; done
