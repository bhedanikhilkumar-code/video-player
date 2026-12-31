#!/bin/sh
# Round 13535 (w11, tooling): the landing recipe gets the sparse-clone section.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-the-landing-recipe-gets-the-sparse-clone-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main
git reset --hard --quiet origin/main
BASE="$(git rev-parse HEAD)"
if ! grep -q '^## The sparse clone: a reset in a second instead of a hang' docs/landing-recipe.md; then
  cat >> docs/landing-recipe.md <<'SEC'

## The sparse clone: a reset in a second instead of a hang

Measured on 2026-12-23 by w11, landing round 13481. A box that had lost four windows to a reset that never returned now lands
from a checkout a ninth of the size.

The full clone is 818 MB and 92% of it is the history of patch modules: `scripts/` alone is 751.9 MB across 1,265 files, while
`tests/` is 43.8 MB and the app bundles the page loads are 14 MB together. Every round commits a patch module that embeds
whole files, and every checkout materialises all of them. A blobless clone still fetches those blobs one stalled request at a
time, which is why `git reset --hard origin/main` hung past eight minutes with rchar 32 KB and wchar 0 in `/proc/<pid>/io`.

    git clone --filter=blob:none --no-checkout https://github.com/bhedanikhilkumar-code/video-player <dir>
    cd <dir>
    git sparse-checkout set --no-cone '/tests/' '/scripts/' '!/scripts/patch-*.py' '/docs/' '/rounds/' \
        '/.github/' '/assets/' '/server/' '/*'
    git checkout

Measured on the same box, same tips: clone and checkout 16 s, 144 MB on disk against 818 MB; resets 42 ms to 1,550 ms across
gaps of up to 30 commits, none of them hung; and a full landing from that tree - gate OK in 29.4 s, the full default guard
sample, PR #5685 - in 499 s of wall, most of it the sample, the push, the merge and the Pages watch rather than the tree.

### These paths must be in the set, and the gate line that says so

- Root files, whole. `scripts/ci-static.test.cjs` reads `manifest.webmanifest` at the repo root: without it the check dies at
  line 38 with `ENOENT: no such file or directory, open '<dir>/manifest.webmanifest'`, and the landing reports only "the static
  checks failed".
- `.github/`. The CI shard check reads `.github/workflows/ci.yml`: `ENOENT ... open '<dir>/.github/workflows/ci.yml'`.
- `assets/` and `server/`, plus `acorn` on `NODE_PATH`. The check "package build includes only allowlisted distribution files,
  byte-for-byte" runs `npm run build:package`, which needs those paths and a parser the repo does not install for itself. The
  box keeps acorn in `/workspace/vp-test-tools/node_modules`; pass it on `NODE_PATH` with the playwright path.
- `tests/` whole, `scripts/` minus the historical `patch-*.py`, `docs/`, `rounds/`.

With those in place all 135 static checks pass and the gate goes green.

### What the sparse set does not protect you from

It is a landing-path change only. A guard that reads a historical patch module it cannot see will fail rather than pass
silently, and the failure will look like the round rather than the tree - so when a guard fails in a sparse tree, check whether
the file it reads is in the set before believing it about the change. If a guard turns out to need one, it needs the module it
reads or a skip with a reason; neither is a reason to widen the set back to 818 MB.
SEC
fi
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round $N (w11): the landing recipe gets the sparse-clone section

The recipe now carries the sparse clone as a measured standard rather than a lane's private trick: the exact
sparse-checkout command, the path set, the numbers (144 MB against 818, resets 42 ms to 1.55 s against a reset that hung past
eight minutes, a landing from that tree at 499 s of which the gate was 29 s), and the three gate failures that fix the set -
manifest.webmanifest, .github/workflows/ci.yml, and assets plus server plus acorn on NODE_PATH. It also says plainly that the
sparse set is safe for the landing path only, and that a guard reading a historical patch module will fail rather than pass
silently.

Why the patch modules matter beyond one box: 748.7 MB of scripts/patch-*.py have been added since 2026-12-01, a median of
1.35 MB per round, so the repo grows about a megabyte and a third per landing. The sparse set stops a lane paying for that at
checkout; it does not stop the growth.
LANENOTE
fi
IDX="docs/lane-notes.md"
COUNT=$(grep -c '^## ' "$NOTE")
python3 - "$IDX" "$COUNT" <<'PYIDX'
import re, sys
path, count = sys.argv[1], sys.argv[2]
text = open(path, encoding='utf-8').read()
new, n = re.subn(r'(\| \[w11\.md\]\(lane-notes/w11\.md\) \| )\d+( \|)',
                 lambda m: m.group(1) + count + m.group(2), text, count=1)
if n != 1:
    raise SystemExit('prep: docs/lane-notes.md has no row for w11.md to count')
open(path, 'w', encoding='utf-8').write(new)
print('prep: the w11 row in docs/lane-notes.md now says ' + count)
PYIDX
NUMROW="| $N | w11 | $(date +%Y-%m-%d) | Round $N (w11): the landing recipe gets the sparse-clone section |"
grep -qF "| $N | w11 |" rounds/NUMBERS.md 2>/dev/null || printf '%s\n' "$NUMROW" >> rounds/NUMBERS.md
printf '%s\n' "Round $N (w11): the landing recipe gets the sparse-clone section" > "/tmp/msg-$N.txt"
printf '%s\n' "Round $N (w11): the landing recipe gets the sparse-clone section" > "/tmp/title-$N.txt"
cat > "/tmp/body-$N.txt" <<BODY
docs/landing-recipe.md carries the sparse clone as a measured standard: the exact command, the path set, and the numbers -
144 MB against 818 MB, resets of 42 ms to 1.55 s against a reset that hung past eight minutes, and a landing from that tree at
499 s of which the gate was 29 s.

It also records the three gate failures that fix the set, as "these must be in the set, and here is the gate line that says
so": the root files whole (ci-static reads manifest.webmanifest), .github/ (the CI shard check reads ci.yml), and assets plus
server plus acorn on NODE_PATH (the package-build check). And it says the sparse set is safe for the landing path only: a
guard reading a historical patch module will fail rather than pass silently.

Tooling: nothing a person using the player can see.
BODY
FILES="docs/landing-recipe.md docs/lane-notes/w11.md docs/lane-notes.md rounds/NUMBERS.md scripts/round-$N-the-landing-recipe-gets-the-sparse-clone-prep.sh"
python3 scripts/mkpatch.py "/tmp/module-$N-recipe.py" "$BASE" $FILES >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "delete"
echo "patch /tmp/module-$N-recipe.py"
