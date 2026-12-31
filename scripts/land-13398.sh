#!/bin/bash
# Round 13398 (w2, tooling) landing: the 13341 prep stops carrying credential-shaped literals.
# No bundle, no version, no tag, and no patch module (mkpatch would record the removed lines, which are the literals).
#   bash scripts/land-13398.sh /path/to/tree
set -u
REPO=${1:-${VP_REPO:-/downloads/vp}}
cd "$REPO" || exit 1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
printf '%s\n' 'Round 13398 (w2, tooling): the prep that carries the guard carries no secret either' > /tmp/msg13398
cp /tmp/msg13398 /tmp/title13398
cat > /tmp/body13398 <<'BODY'
The scan went red again on 13394, two rounds after 13361 fixed it. 13361 fixed the Gitleaks guard's negative samples, but
scripts/prep-13341.py embeds that guard's text and was committed by 13341 itself, so the three literals were still on main
in a file nobody was looking at: the fix cleaned the file being written, not the file already landed.

Same fix, same shape: the samples in that prep are assembled at run time - 'sk' + '-live-' + the rest, the JWT from its
three parts - so no credential-shaped literal exists in it. The guard is
tests/round13398-a-prep-carries-no-credential-literal.test.cjs: the prep carries no credential shape, and it still carries
the guard text it re-applies, so the fix cannot empty the file and pass. Red on the base at both cases, green with the edit.

No patch module, on purpose: mkpatch records the lines a round removes, and the lines this round removes are the literals.
The prep itself builds the block it replaces from fragments for the same reason.

The sentence this round exists to carry: a fixture that has to look like a secret gets written as a secret - assemble it at
run time instead. It applies to the guard, to the prep that embeds the guard, and to the next negative fixture anybody
writes; w3's round13366 guard hit the same thing on 13394 line 23.

Tooling round: no bundle, no version, no tag. The proof is a later scan reading success with these findings gone; this
merge touches scripts/, which is not in the push filter, so it will not trigger one itself.
BODY
python3 scripts/prep-13398.py "$REPO" || exit 1
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE (13341 prep samples, no patch module)"
python3 scripts/land.py --lane w2 --branch w2/prep-13341-fixtures --base "$BASE" \
  --message-file /tmp/msg13398 --title-file /tmp/title13398 --body-file /tmp/body13398 \
  --files scripts/prep-13341.py tests/round13398-a-prep-carries-no-credential-literal.test.cjs \
    docs/lane-notes/w2.md docs/lane-notes.md \
    scripts/prep-13398.py scripts/land-13398.sh \
  --test tests/round13398-a-prep-carries-no-credential-literal.test.cjs \
  --prep "python3 scripts/prep-13398.py '$REPO'" --repo-dir "$REPO"
