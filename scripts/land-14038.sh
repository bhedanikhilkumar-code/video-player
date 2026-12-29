#!/bin/bash
# Round 14038 (w22) landing: the ZIP and the npm tarball carry the same files, all allowlisted. Foreground, one call.
set -u
REPO=${1:-${VP_REPO:-$PWD}}
cd "$REPO" || exit 1
export VP_CALL_BUDGET=1200 VP_LAND_REEXEC=1 PYTHONDONTWRITEBYTECODE=1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
N=${LAND_NUMBER:-14038}
BASE=$(git rev-parse HEAD)
printf '%s\n' 'Round 14038 (w22): the two archives carry the same files, and every one is allowlisted' > /tmp/msg$N
cp /tmp/msg$N /tmp/title$N
cat > /tmp/body$N <<'BODY'
Tooling round: the release path, no user-facing change.

Measured on v75.4 first: the ZIP and the npm tarball carried the same 26 files with identical sha256, so they did not
disagree. What was missing was the check. scripts/check-packed-parity.sh compares the tarball against the built directory;
the ZIP was compared to nothing, and no check asked whether a file in either archive is one the package may ship - a file
that reached dist/ by accident would have been published twice with no sentence about it.

scripts/check-release-assets.py answers all of it in one place: every path in the ZIP and in the tarball matches the built
directory byte for byte, the two archives agree with each other, every path is covered by package.json "files" (plus
package.json and README.md, which npm includes whatever that field says), and every app-* or lang-* bundle index.html asks
for is in both. publish-release.sh runs it before it creates the release.

The same measurement found one allowlist entry naming a file this repository does not have, _redirects in package.json
"files". It is left for a package.json round: a change there is a version-file change and this round is not one.

Guard: tests/round14038-the-two-archives-carry-the-same-files.test.cjs, five cases, red on the base and green on the tree.
BODY
python3 scripts/land.py --lane w22 --branch w22/round-$N --base "$BASE" --no-watch \
  --message-file /tmp/msg$N --title-file /tmp/title$N --body-file /tmp/body$N \
  --files scripts/check-release-assets.py scripts/publish-release.sh \
    tests/round$N-the-two-archives-carry-the-same-files.test.cjs docs/lane-notes/w22.md docs/lane-notes.md \
    rounds/NUMBERS.md scripts/patch-$N.py scripts/prep-$N.py scripts/land-$N.sh \
  --patch scripts/patch-$N.py \
  --test tests/round$N-the-two-archives-carry-the-same-files.test.cjs \
  --prep "VP_NUM=$N python3 scripts/prep-$N.py" --repo-dir "$REPO" > /tmp/land$N.log 2>&1
