#!/bin/bash
# Round 13341 (w2, tooling) landing: the Gitleaks allowlist becomes the storage-key shape, plus its guard.
# No bundle, no version, no tag. Run from a clean tree at the base this prep expects:
#   bash scripts/land-13341.sh /path/to/tree
set -u
REPO=${1:-${VP_REPO:-/downloads/vp}}
cd "$REPO" || exit 1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
printf '%s\n' 'Round 13341 (w2, tooling): the Gitleaks allowlist is the storage-key shape, not a list of names' > /tmp/msg13341
cp /tmp/msg13341 /tmp/title13341
cat > /tmp/body13341 <<'BODY'
The Gitleaks scan was red on the tip at 18:52 for index.html:6187 - `var STALE_KEY13266 = "vp-stale-dismissed13266.v1"`,
rule generic-api-key, one finding. That is a localStorage key name, not a credential, and it is the second time tonight:
BRK_KEY301 was the first, renamed by 13229.

The cause is the allowlist's shape, not the string. It named 16 keys explicitly, so every round that adds a storage key
turns the scan red until someone extends the list, and CI stays red in between. The list becomes the shape the app
actually uses - a quoted string that is exactly vp-, a lowercase slug and a version suffix - scoped to generic-api-key and
to the secret value only.

Wide on purpose, and the description in the file says why: no credential format is all-lowercase, hyphen-only and
terminated by a version suffix. sk-, ghp_, AKIA, JWTs, base64 with mixed case or +/=, and PEM blocks all fail the pattern
on case or on characters. It allows 106 of the 155 vp- literals in index.html today, 98 of which the old list did not
name; the alternative was 98 more entries and the same churn on the next key.

The 16-name enumeration is replaced rather than extended, so the diff also prunes eight names that no longer exist.

The guard is tests/gitleaks-storage-key-shape.test.cjs, a node guard, four cases: the shape allows the flagged literal and
the keys the app already had; it does not allow sk-, ghp_, AKIA, a JWT, base64 with + and /, or an uppercase-suffixed vp-
name; the allowlist carries the shape itself and no alternation of names; and the test-hook entry is untouched. Two of the
four are red on the base config, and the negative cases are the half that matters - an allowlist's risk is a false negative.

Tooling round: no bundle, no version, no tag. The proof is the scan itself, because .gitleaks.toml is inside the scan's own
path filter: landing this forces a Gitleaks run, and success there with STALE_KEY13266 still at index.html:6187 is the
evidence.
BODY
python3 scripts/prep-13341.py "$REPO" || exit 1
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE (Gitleaks storage-key shape + guard)"
python3 scripts/land.py --lane w2 --branch w2/gitleaks-storage-key-shape --base "$BASE" \
  --message-file /tmp/msg13341 --title-file /tmp/title13341 --body-file /tmp/body13341 \
  --files .gitleaks.toml tests/gitleaks-storage-key-shape.test.cjs \
    docs/lane-notes/w2.md docs/lane-notes.md \
    scripts/prep-13341.py scripts/land-13341.sh scripts/patch-13341.py \
  --patch scripts/patch-13341.py \
  --test tests/gitleaks-storage-key-shape.test.cjs \
  --prep "python3 scripts/prep-13341.py '$REPO'" --repo-dir "$REPO"
