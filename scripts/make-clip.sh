#!/bin/sh
# Round 11941 (w2): the webm clip two playback guards need, in one command.
#
# round11614 and round11814 play a real video, so they cannot invent the bytes the way round12412 now does. They read
# /tmp/clip.webm, and nothing in this repository created it: on a clean machine both died with ENOENT before opening a
# browser. This makes the clip; the guards say so in one line when it is missing.
#
# usage: sh scripts/make-clip.sh [PATH]        (default: /tmp/clip.webm)
set -eu
OUT=${1:-/tmp/clip.webm}
if ! command -v ffmpeg >/dev/null 2>&1; then
  echo "make-clip: ffmpeg is not on PATH, so the clip cannot be made here. Install ffmpeg, or copy any three-second webm to $OUT." >&2
  exit 1
fi
ffmpeg -loglevel error -f lavfi -i testsrc=duration=3:size=320x240:rate=25 -c:v libvpx -b:v 200k -y "$OUT"
echo "make-clip: wrote $OUT ($(wc -c < "$OUT") bytes)"
