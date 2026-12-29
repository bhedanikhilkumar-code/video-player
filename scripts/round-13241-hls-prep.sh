#!/bin/sh
# Round 13241 (core lane): re-apply the HLS-link round onto the base the lock holds, relink, derive the version from that
# base, write the round's message files if they are not there, and print the plan land.py reads.
#
# Deterministic on the base it is given: every run resets to origin/main, removes the bundles index.html does not name, applies
# the same edit, relinks, and derives the version from the package.json it just read. Run it before the landing (so the module
# exists) and again inside the lock (so the version is derived there). It refuses a base whose version it cannot move forward.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-hls-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
# The base is read AFTER the fetch, from origin/main as it is now, never before it: a base captured before the fetch is a
# base that may already be stale, and land.py adopts the base this prep prints.
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
# The stale-bundle delete stays and stays AFTER the reset: a bundle the new base does not carry is left by the reset in the
# tree, and the relink then finds two app-1 bundles and refuses.
NAMED=$(grep -o 'app-1\.[0-9a-f]*\.js' index.html | head -1)
# Only the UNTRACKED bundles go. A bundle the base tracks is not mine to delete, even when index.html does not name it:
# app-2 to app-5 are tracked and unnamed by index.html, and deleting them made check-bundles report three bundles missing.
# git ls-files is the test - tracked, leave it; untracked, delete it.
for f in app-*.[0-9a-f]*.js; do
  [ -e "$f" ] || continue
  [ "$f" = "$NAMED" ] && continue
  git ls-files --error-unmatch "$f" >/dev/null 2>&1 && continue
  echo "prep: removing an untracked bundle: $f" >&2
  rm -f "$f"
done
[ -f "$NAMED" ] || { echo "prep: index.html names $NAMED and the base does not carry it" >&2; exit 3; }
python3 "scripts/round-$N-hls-apply.py" || exit $?
node scripts/vp-relink.cjs "$NAMED" >/dev/null
NEWB=$(ls app-1.*.js)
# The version is derived from the base just read: one step above it, never a number carried in from an earlier run.
python3 - "$BASE" <<'PY'
import json, re, subprocess, sys
base = sys.argv[1]
raw = subprocess.run(['git', 'show', base + ':package.json'], capture_output=True, text=True, check=True).stdout
old = json.loads(raw)['version']
m = re.match(r'^(\d+)\.(\d+)\.(\d+)$', old)
if not m:
    sys.exit('prep: the base version %r is not major.minor.patch' % old)
major, minor, _patch = (int(x) for x in m.groups())
minor += 1
if minor > 9:
    major, minor = major + 1, 0
new = '%d.%d.0' % (major, minor)
cur = open('package.json', encoding='utf-8').read()
if json.loads(cur)['version'] != old:
    sys.exit('prep: package.json in the tree is not the base version (%r vs %r)' % (json.loads(cur)['version'], old))
open('package.json', 'w', encoding='utf-8').write(cur.replace('"version": "%s"' % old, '"version": "%s"' % new, 1))
after = json.loads(open('package.json', encoding='utf-8').read())['version']
if after != new or not (major, minor, 0) > tuple(int(x) for x in m.groups()):
    sys.exit('prep: the version written (%r) is not ahead of the base (%r)' % (after, old))
print('prep: version %s -> %s' % (old, new))
PY
TEST="tests/round$N-an-m3u8-link-is-answered-as-hls.browser.cjs"
[ -f "$TEST" ] || { echo "prep: the round's test is not in the tree: $TEST" >&2; exit 4; }
if [ ! -f "/tmp/msg-$N.txt" ] || [ ! -f "/tmp/title-$N.txt" ] || [ ! -f "/tmp/body-$N.txt" ]; then
  printf '%s\n' "Round $N (core lane): an .m3u8 link is answered as an HLS stream, not blamed on the site" > "/tmp/msg-$N.txt"
  printf '%s\n' "Round $N (core lane): an .m3u8 link is answered as an HLS stream, not blamed on the site" > "/tmp/title-$N.txt"
  cat > "/tmp/body-$N.txt" <<BODY
The local card's Play a direct link row hands any http address to the video element. An .m3u8 address is an HLS playlist, not a
media file: Safari and iOS play it natively, Chrome and Firefox have no HLS engine, the element errors, and the row then said
"This link would not play here - the site may not allow playing on other pages" - blaming the host for a gap in the browser.

Measured on the base in Chrome: https://example.test/stream.m3u8 plus Play link left that site-blaming sentence on the row and
the address on the element as its source.

The row recognises the address now. A browser that answers nothing to canPlayType("application/vnd.apple.mpegurl") is answered
before anything is handed over: "This browser cannot play .m3u8 (HLS) streams. Safari and iOS can play them; Chrome and Firefox
cannot without an HLS engine this app does not include." Where the browser answers anything the stream is handed over, and an
HLS source that then fails is named as HLS rather than as the site. A plain .mp4 link keeps the old sentence.

canPlayType is not trusted beyond the empty answer: measured in headless Chrome 159, it answers "maybe" for
application/vnd.apple.mpegurl on a browser that cannot decode HLS at all, so the element's own error is the other half of the
answer. One new sentence with Hindi and Gujarati rows; no other words changed; no HLS engine is shipped.

Proved by driving it: tests/round13241-an-m3u8-link-is-answered-as-hls.browser.cjs refuses the link in a browser stubbed to answer
nothing and checks nothing reached the element, drives the real Chrome where the address is handed over and the element fails,
and checks the row still names HLS - and that a .mp4 link keeps the site sentence. On the base it fails by name with the
site-blaming sentence quoted.

User-facing: an .m3u8 (HLS) link is now answered for what it is - played where the browser can, and refused with the real
reason where it cannot, instead of being blamed on the site.
BODY
fi
python3 scripts/mkpatch.py "/tmp/module-$N-hls.py" "$BASE" index.html "$NAMED" "$NEWB" scripts/bundles.manifest package.json "$TEST" "scripts/round-$N-hls-apply.py" "scripts/round-$N-hls-prep.sh" docs/lane-notes/core.md docs/lane-notes.md rounds/NUMBERS.md >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files index.html $NEWB scripts/bundles.manifest package.json $TEST scripts/round-$N-hls-apply.py scripts/round-$N-hls-prep.sh docs/lane-notes/core.md docs/lane-notes.md rounds/NUMBERS.md"
echo "delete $NAMED"
echo "patch /tmp/module-$N-hls.py"
