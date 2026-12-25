#!/usr/bin/env bash
# Refuse a packed tarball whose contents differ from the directory it was packed from.
#
# Round 12669 (lane 13): the file-set and parity check lived only after `npm publish`, comparing dist/video-player against a
# fresh registry download - and a published version is immutable, so a tarball that lost a file (the language packs are
# the ones that move between builds) could be caught but not replaced. The same comparison now runs on the tarball npm
# just packed, before anything is published, and the registry comparison stays where it is: that one proves the registry
# holds what was published, which is a different fact.
#
# usage: check-packed-parity.sh <built-dir> <tarball>
set -euo pipefail
built=${1:?the built directory to compare against}
tarball=${2:?the packed tarball to check}
[ -d "$built" ] || { echo "Not checking $tarball: the built directory $built does not exist." >&2; exit 2; }
[ -f "$tarball" ] || { echo "Not checking $tarball: no such tarball, so there is nothing to compare." >&2; exit 2; }
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
tar -xzf "$tarball" -C "$work"
[ -d "$work/package" ] || { echo "Not checking $tarball: it unpacks to no package/ directory, so it is not a packed package." >&2; exit 2; }
if ! diff -rq "$built" "$work/package"; then
  echo "Not shipping $tarball: it does not match $built, so the tarball and the built directory disagree before anything is published." >&2
  exit 1
fi
echo "The tarball matches $built, file for file."
