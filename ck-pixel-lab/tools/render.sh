#!/usr/bin/env bash
# render.sh keyframes | animatic | film | film-v2   -> out/
set -euo pipefail; cd "$(dirname "$0")/.."; mkdir -p out build
B=build/bundle; npx remotion bundle --out-dir "$B" --log=error >/dev/null
BR=(); [ -x /opt/pw-browsers/chromium ] && BR=(--browser-executable=/opt/pw-browsers/chromium)
case "$1" in
 keyframes) for k in 1-character 2-jaw-locked 3-anatomy 4-clinic; do npx remotion still "$B" "EP01-KF-$k" "out/EP01_KF_$k.png" "${BR[@]}" --log=error; done;;
 animatic) npx remotion render "$B" EP01-Animatic out/EP01_animatic_5s.mp4 "${BR[@]}" --codec=h264 --crf=14 --pixel-format=yuv420p --image-format=png --muted --log=error;;
 film) npx remotion render "$B" EP01-Film out/EP01_film.mp4 "${BR[@]}" --codec=h264 --crf=16 --pixel-format=yuv420p --image-format=png --concurrency=4 --log=error;;
 film-v2) npx remotion render "$B" EP01-Film-V2 out/EP01_film_V2.mp4 "${BR[@]}" --codec=h264 --crf=16 --pixel-format=yuv420p --image-format=png --concurrency=4 --log=error;;
esac; ls -la out
