#!/usr/bin/env python3
"""Round 14957 (w29, tooling): the two order guards read the calls land.py makes now.

The merge is asked for through merge_with_ledger_refresh (round w13's merge train passes merge_once to it), and the wait for
a check is decided and taken by wait_for_merge_check. Both guards pinned the older names, so they were red on main while the
thing they are named for - the lock going back before the claim clearing, and the wait sitting between the push and the
merge - had not changed at all.
"""
import io, sys

EDITS = [
    ('tests/round12456-the-lock-goes-back-before-anything-else.test.cjs',
     "const mergeAt = src.indexOf('merge = merge_once(');",
     """// Round 14957 (w29): the merge is asked for through merge_with_ledger_refresh now (round w13's merge train passes merge_once
// to it), so the anchor is the call that really merges. This guard's subject is unchanged: where the release sits.
const mergeAt = src.indexOf('merge = merge_with_ledger_refresh(');"""),
    ('tests/round13753-merge-wait.test.cjs',
     """const wait = src.indexOf('settle_checks_before_merge(sha, tok)');
const merge = src.indexOf('merge = merge_once(pr, title)');""",
     """// Round 14957 (w29): the wait is decided and taken by wait_for_merge_check now, and the merge is asked for through
// merge_with_ledger_refresh. The wiring this guard is named for is unchanged - the push, then the wait, then the merge.
const wait = src.indexOf('wait_for_merge_check(sha, tok,', push);   // the call, not the definition above it
const merge = src.indexOf('merge = merge_with_ledger_refresh(');"""),
]

for path, old, new in EDITS:
    s = io.open(path, encoding='utf-8').read()
    if 'Round 14957 (w29)' in s:
        print('%s: already applied' % path)
        continue
    if s.count(old) != 1:
        raise SystemExit('%s: the anchor is not there (%d matches)' % (path, s.count(old)))
    io.open(path, 'w', encoding='utf-8', newline='\n').write(s.replace(old, new, 1))
    print('%s: reads the call it makes now' % path)
