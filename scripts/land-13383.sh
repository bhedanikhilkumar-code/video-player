#!/bin/bash
# Round 13383 (w2, tooling) landing: the push filter covers the secret-scanning guards.
# No bundle, no version, no tag. Run from a clean tree at the base this prep expects:
#   bash scripts/land-13383.sh /path/to/tree
set -u
REPO=${1:-${VP_REPO:-/downloads/vp}}
cd "$REPO" || exit 1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
printf '%s\n' 'Round 13383 (w2, tooling): a round that changes the secret-scanning guard triggers the scan' > /tmp/msg13383
cp /tmp/msg13383 /tmp/title13383
cat > /tmp/body13383 <<'BODY'
13361 changed the Gitleaks guard's fixtures - the round that stopped the scan reporting a false positive - and produced no
CI run at all: not cancelled, not queued, zero runs for that sha. ci.yml's push trigger is path-filtered to the gate's own
machinery and its security inputs, and it named tests/security_* and nothing under tests/gitleaks-*. The scan ran on 13341
only because that round touched .gitleaks.toml itself. A guard that is invisible to the gate is a guard nobody proves, and
the one night it mattered it was the guard that decides whether a secret is reported.

The filter gains tests/gitleaks-*. The guard is tests/gitleaks-paths-trigger-the-scan.test.cjs, three cases: every
tests/gitleaks-* guard in the tree is inside the push paths filter; the filter keeps the security inputs it already names;
and it does not widen to tests/** or tests/, because a filter that covers every test file is a gate per merge again, which
is the thing the filter exists to avoid. Red on the base at the first case, green with the entry.

The parser skips comment and blank lines inside the list, because YAML allows them and this filter now carries one: a guard
that stopped reading at the first comment would go quiet the day someone documented the entry beside it.

Tooling round: no bundle, no version, no tag. This round's own merge touches ci.yml, so it triggers the run it is about.
BODY
python3 scripts/prep-13383.py "$REPO" || exit 1
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE (push filter + guard)"
python3 scripts/land.py --lane w2 --branch w2/gitleaks-paths-filter --base "$BASE" \
  --message-file /tmp/msg13383 --title-file /tmp/title13383 --body-file /tmp/body13383 \
  --files .github/workflows/ci.yml tests/gitleaks-paths-trigger-the-scan.test.cjs \
    docs/lane-notes/w2.md docs/lane-notes.md \
    scripts/prep-13383.py scripts/land-13383.sh scripts/patch-13383.py \
  --patch scripts/patch-13383.py \
  --test tests/gitleaks-paths-trigger-the-scan.test.cjs tests/gitleaks-storage-key-shape.test.cjs \
  --prep "python3 scripts/prep-13383.py '$REPO'" --repo-dir "$REPO"
