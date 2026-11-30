#!/usr/bin/env bash
# Cut the six ElevenLabs takes (assets/voice/raw1…raw6.mp3, «Принц Нури», eleven_multilingual_v2) into the narration
# segments placed by src/voice.js, with a gentle tempo of 1.07 (pitch preserved) so the film keeps ≈ 61 s.
set -euo pipefail
cd "$(dirname "$0")/../assets/voice"
TEMPO=1.07
cut() { ffmpeg -y -v error -ss "$2" -to "$3" -i "$1" -af "atempo=$TEMPO,afade=t=in:d=0.015,areverse,afade=t=in:d=0.04,areverse" -ar 48000 -ac 1 "$4.wav"; }
cut raw1.mp3 0     5.33  v1
cut raw2.mp3 0     3.50  v2a
cut raw2.mp3 3.50  7.84  v2b
cut raw3.mp3 0     2.47  v3a
cut raw3.mp3 2.47  4.71  v3b
cut raw3.mp3 4.71  6.85  v3c
cut raw3.mp3 6.85  9.56  v3d
cut raw4.mp3 0     1.94  v4
cut raw5.mp3 0     3.40  v5a
cut raw5.mp3 3.40  7.89  v5b
cut raw5.mp3 7.89  13.80 v5c
cut raw6.mp3 0     9.98  v6
for f in v*.wav; do printf '%s %s\n' "$f" "$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$f")"; done
