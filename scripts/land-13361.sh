#!/bin/bash
# Round 13361 (w2, tooling) landing: the Gitleaks guard's fixtures stop being credential-shaped literals.
# No bundle, no version, no tag, and no patch module (mkpatch would record the removed lines, which are the leak).
#   bash scripts/land-13361.sh /path/to/tree
set -u
REPO=${1:-${VP_REPO:-/downloads/vp}}
cd "$REPO" || exit 1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
printf '%s\n' 'Round 13361 (w2, tooling): the guard that proves a secret is caught is itself scanned' > /tmp/msg13361
cp /tmp/msg13361 /tmp/title13361
cat > /tmp/body13361 <<'BODY'
13341 replaced the Gitleaks storage-key list with the storage-key shape, and the allowlist works: on that merge's scan
STALE_KEY13266 appears zero times, index.html:6187 untouched. But the scan read failure on six findings, all of them in the
round's own guard - tests/gitleaks-storage-key-shape.test.cjs:52, 53, 55 and the same three again in
scripts/prep-13341.py:98, 99, 101, which embeds the guard's text. Rules generic-api-key, github-pat, jwt: my sk- sample,
my ghp_ sample, my JWT sample.

The negative half of that guard is right. An allowlist's whole risk is a false negative, so the guard has to hold real
credential shapes and prove they are still reported. The fixture was the leak: I proved the rule and shipped the thing the
rule exists to catch, and the scanner cannot tell a fixture from a secret any more than the person reading the log can.

So the samples are assembled at run time - 'sk' + '-live-' + the rest, the JWT from its three parts - and the assertions do
not change: the guard tests the assembled strings against the allowlist exactly as before. No path allowlist, no per-file
exclusion, no exclusion of the guard. The scanner keeps scanning test files; the test stops carrying secrets.

No patch module in this round, on purpose: mkpatch records the lines a round removes, and the lines this round removes are
the credential-shaped fixtures, so a patch module would put them back in the tree it is meant to clean.

The proof is the run: .gitleaks.toml and the guard are both inside the scan's path filter, so the merge's Gitleaks check
reading success with zero findings, with STALE_KEY13266 still at index.html:6187, is the evidence.
BODY
python3 scripts/prep-13361.py "$REPO" || exit 1
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE (the guard's fixtures, no patch module)"
python3 scripts/land.py --lane w2 --branch w2/gitleaks-guard-fixtures --base "$BASE" \
  --message-file /tmp/msg13361 --title-file /tmp/title13361 --body-file /tmp/body13361 \
  --files tests/gitleaks-storage-key-shape.test.cjs docs/lane-notes/w2.md docs/lane-notes.md \
    scripts/prep-13361.py scripts/land-13361.sh \
  --test tests/gitleaks-storage-key-shape.test.cjs \
  --prep "python3 scripts/prep-13361.py '$REPO'" --repo-dir "$REPO"
