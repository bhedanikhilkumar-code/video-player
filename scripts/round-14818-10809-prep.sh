#!/bin/sh
# Round 14818 (w29, tooling): round10809's fixture mentions the file in real code, not in a comment.
set -e
cd "$(git rev-parse --show-toplevel)"
BASE="${VP_BASE:-${1:-$(git rev-parse HEAD)}}"
git reset --hard --quiet "$BASE"
python3 scripts/round-14818-10809-guard-apply.py || exit $?
python3 scripts/mkpatch.py /tmp/module-14818.py "$BASE" \
  tests/round10809-over-budget-is-a-failure.test.cjs \
  scripts/round-14818-10809-guard-apply.py scripts/round-14818-10809-prep.sh >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files tests/round10809-over-budget-is-a-failure.test.cjs scripts/round-14818-10809-guard-apply.py scripts/round-14818-10809-prep.sh"
echo "delete"
echo "patch /tmp/module-14818.py"
