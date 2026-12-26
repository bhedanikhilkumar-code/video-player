#!/bin/sh
# Round 13582 (w11, tooling): the landing recipe gets the instrument rules, the sparse-set extras and the volume rule.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-the-recipe-gets-the-instrument-rules-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main
git reset --hard --quiet origin/main
BASE="$(git rev-parse HEAD)"
if ! grep -q '^## The instruments: what a green gate does not tell you' docs/landing-recipe.md; then
  cat >> docs/landing-recipe.md <<'SEC'

## The instruments: what a green gate does not tell you

Three rules from 2026-12-23, each paid for by a round that reported success it did not have. They are one paragraph because
they are one mistake: an instrument that reports a single number for many things cannot say what happened.

- A gate OK is a statement about the prepared tree, never about the commit. After a merge, run `git show --name-only` on the
  landed commit and check the file list against what the round intended - every file present, nothing missing. Round 13515
  landed with two files where its patch module declared thirteen bodies: the guard went to main without the runner patch, the
  ci.yml job or its markers, and main carried a red guard while the gate had said OK.
- A loop over guards must not report one status for all of them. `for f in $(ls tests/*.cjs); do node "$f"; done` returns the
  status of the last command, so a guard can fail and the lane still sees exit 0 - which is what happened to round 13293: it
  printed its assertion, failed, and the lane reported PASS. Collect every failure, exit non-zero, name each one.
- A guard must not assert an exact sentence. Round 8739 is red on main with four of its five cases passing, because the one
  failing case asserts the refusal says "the file moved" while the message now names the hash the tree holds and quotes the
  commit it came from - which is better. Assert the behaviour and the facts that must appear (a wrong declared hash is
  refused, the file is named, the hash the tree holds appears), never the phrasing. A guard keyed to wording goes red every
  time somebody improves the wording, and a red that means "this got better" costs a window and teaches a lane to distrust
  its own guard.

### Three more things the sparse set needs, and one number to read first

- `npm ci --ignore-scripts` in the clone. The static check runs `npm run build:package`, which needs the devDependency acorn;
  without it the check dies with "the stripper needs the acorn parser, and this worktree does not have it installed". Three
  seconds, three packages - cheap enough that nobody should decide otherwise.
- `mkpatch --declarations-only rounds/NUMBERS.md`, so the module declares the ledger row instead of writing the file back,
  and the module declares that file's base hash. A module that writes rounds/NUMBERS.md whole trips the base-content check
  whenever a merge lands in between, so the round needs a quiet tip to land at all.
- The version is computed under the lock, not before it. A prep that computes the version, then queues eight minutes for
  `refs/locks/land`, is computing against a tip that has moved: the round gets refused once per version somebody else
  published while it waited. Keep the older rule - take the version from the tip at prep - with its caveat: it only holds
  when the prep and the lock are the same moment. Make the prep fast (apply, relink, bump the version, append the note,
  write the patch module, about a second and a half, no guard runs) and pass it to the landing, so the version is derived
  from the tip land.py is holding the lock on. The red and green runs are recorded once in the prep's full form, and the
  landing still runs the round's own guard on the tree it commits.
- Before a landing, read 64 bytes of every `tests/*.cjs` in the tree and count the failures. Six seconds on a good volume;
  on a bad one it never finishes, and either result tells you which volume you are on before you spend a window. Measured on
  this box: /tmp (dev/root) 8,715 files, 0 unreadable, 6.1 s; /workspace (the s3 agent volume) did not finish the same walk
  in 120 s. Never keep a landing tree on /workspace - it is also the tree that hung eight minutes in `git reset` and threw
  the EIO inside scripts/ci-static.test.cjs.

### The cost follows the guards, not the directory

What a landing costs is set by the number of guards that name the files it touches, not by where those files live. A docs
round that names 106 guards costs what a scripts/land.py round costs, because both put the heavy tier in the sample: an app
round samples about 24 guards and costs roughly four minutes end to end, while a round whose sample runs whole landings
in-process can cost ten minutes before it even reaches the queue. So do not split tooling work into several small rounds -
each one pays the sample again. Batch it into one, and keep the app rounds coming.
SEC
fi
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<'LANENOTE'

## Round 13582 (w11): the recipe gets the instrument rules

The landing recipe now carries, in its own sections: the three instrument rules (verify the landed commit's file list, never
report a batch from one exit code, never assert an exact sentence), the three sparse-set extras and the volume number
(npm ci --ignore-scripts for acorn, mkpatch --declarations-only for the ledger row with its base hash, the version computed
under the lock with the older rule kept and its caveat, and the pre-landing unreadable-file count with the /tmp against
/workspace measurement), and the cost rule - a landing costs what the guards naming its files cost, not what its directory
costs, so tooling work is batched into one round rather than split.

Each of them was paid for today: 13515's two-file commit behind a green gate, 13293's loop that returned the last command's
status, 8739's wording assertion that went red because the message improved, the acorn failure in a fresh sparse clone, the
ledger row written whole, the version computed before an eight-minute queue, and the s3 volume that made a checkout unusable
while /tmp was clean.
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
NUMROW="| $N | w11 | $(date +%Y-%m-%d) | Round $N (w11): the recipe gets the instrument rules |"
grep -qF "| $N | w11 |" rounds/NUMBERS.md 2>/dev/null || printf '%s\n' "$NUMROW" >> rounds/NUMBERS.md
printf '%s\n' "Round $N (w11): the recipe gets the instrument rules" > "/tmp/msg-$N.txt"
printf '%s\n' "Round $N (w11): the recipe gets the instrument rules" > "/tmp/title-$N.txt"
cat > "/tmp/body-$N.txt" <<'BODY'
docs/landing-recipe.md now carries the three instrument rules from today, each paid for by a round that reported success it did
not have: a gate OK is about the prepared tree, never the commit, so verify the landed commit's file list (13515 landed two
files where its module declared thirteen); a loop over guards must not report one status for all of them (13293 printed its
assertion, failed, and the lane saw exit 0); and a guard must not assert an exact sentence (8739 is red on main because the
message improved).

It also carries the three sparse-set extras with the number that decides which volume you are on: npm ci --ignore-scripts for
acorn, mkpatch --declarations-only for the ledger row with its base hash, the version computed under the lock with the older
rule kept and its caveat, and the pre-landing unreadable-file count - /tmp read 8,715 files with 0 unreadable in 6.1 s while
/workspace did not finish the same walk in 120 s.

And the cost rule: a landing costs what the guards naming its files cost, not what its directory costs, so tooling work is
batched into one round rather than split.

Tooling: nothing a person using the player can see.
BODY
FILES="docs/landing-recipe.md docs/lane-notes/w11.md docs/lane-notes.md rounds/NUMBERS.md scripts/round-$N-the-recipe-gets-the-instrument-rules-prep.sh"
python3 scripts/mkpatch.py "/tmp/module-$N-recipe2.py" "$BASE" $FILES >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "delete"
echo "patch /tmp/module-$N-recipe2.py"
