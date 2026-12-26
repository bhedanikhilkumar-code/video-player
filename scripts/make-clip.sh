#!/bin/sh
# Round 11941 (w2): the webm clip two playback guards need, in one command.
#
# round11614, round11814 and round12410 play a real video, so they cannot invent the bytes the way round12412 and
# round12433 now do. They read /tmp/clip.webm, and nothing in this repository created it: on a clean machine they died
# with ENOENT before opening a browser. This makes the clip, webm or mp4 by the path's extension; the guards say so in
# one line when it is missing. round9376 needs the mp4 shape at /tmp/uf/good.mp4.
#
# usage: sh scripts/make-clip.sh [PATH]        (default: /tmp/clip.webm; an .mp4 path makes an mp4)
set -eu
OUT=${1:-/tmp/clip.webm}
case "$OUT" in
  *.mp4) FMT=mp4; ARGS="-c:v libx264 -pix_fmt yuv420p" ;;
  *)     FMT=webm; ARGS="-c:v libvpx -b:v 200k" ;;
esac
if ! command -v ffmpeg >/dev/null 2>&1; then
  echo "make-clip: ffmpeg is not on PATH, so the clip cannot be made here. Install ffmpeg, or copy any three-second webm to $OUT." >&2
  exit 1
fi
mkdir -p "$(dirname "$OUT")"
ffmpeg -loglevel error -f lavfi -i testsrc=duration=3:size=320x240:rate=25 $ARGS -y "$OUT"
echo "make-clip: wrote $OUT ($(wc -c < "$OUT") bytes)"
