#!/usr/bin/env python3
"""Round 13449 (w9): VP_GUARD_COST is a timeout, not a budget, and a kill on the base pass is not inherited evidence.

W17 found the knob while working around its call wall. The trap is worse than a knob that kills guards: land.py returns a
guard killed on the base pass as red on the base (3821), and red on the base is the waived list, so lowering the value
manufactures inherited waivers and a green landing that measured nothing while the log claims main was red.

The lane note records the rule and the lines that make it true. Nothing in the app or the tooling changes in this round.
"""
import sys

NOTE = 'docs/lane-notes/moments-notes-lyrics.md'
MARK = '## Round 13449 (w9): VP_GUARD_COST is a timeout, not a budget'

TEXT = """
## Round 13449 (w9): VP_GUARD_COST is a timeout, not a budget

`VP_GUARD_COST` reads like a budget a lane can lower to make a landing fit inside one call. It is not a budget. It is the
per-guard node timeout: the base pass runs each guard with `timeout=min(budget or GUARD_COST, left)` (land.py:3814), and the
second pass, for the guards the wall did not reach, runs them again at the same number (3852 passes no budget, so it falls
back to `GUARD_COST`). Its only other use is subtracting it from the wall estimate when a round passes `--no-guards` (2319).
The knob for fitting a call is `VP_CALL_BUDGET`.

The half that bites is what a kill means on the base pass. Line 3821 is `except subprocess.TimeoutExpired: return rel`: a guard
killed there comes back as red on the base, and `split_guard_failures` files every red-on-base guard as inherited, which is the
waived list. On the tree side a guard killed twice alone does land in `failed` and `over_budget` (4054-4060), but
`over_budget_blockers` only blocks when the landing edits that guard (3746). Put together: lowering `VP_GUARD_COST` on a round
that does not edit the slow guards kills them on the base, inherits them as if main were red, waives their own failure, and
prints a green landing that measured nothing while the log claims main was red.

So a guard killed on the base pass is not evidence that main is red, and it must not be inherited as if it were. Read a kill
as unmeasured. The over-budget block stays exactly as it is, because a check the round itself edited has to run.

Measured 2026-12-23 08:07 at tip 3e2d6c88: `git grep VP_GUARD_COST` over `scripts tests .github docs` finds only the
definition at line 648, no land log on this box names the variable, and no commit message on main does either. So no landing
is known to have run with a lowered value. That is what one box can see, not what every lane's box saw.

## The one version in the backfill with no tag

`45.8.1` at `161ddd31` carries no tag, and that is deliberate rather than a miss. Every other version in the backfill got a
signed annotated tag, 56 of them pushed in one push on 2026-12-22 at 18:10, and each reads `verified:true` at GitHub. This one
is left alone because a tag is a claim that a version shipped; writing one after the fact makes the claim retrospectively.
"""

s = open(NOTE, encoding='utf-8').read()
if MARK in s:
    sys.exit('apply: round 13449 is already in %s, so nothing to append' % NOTE)
if not s.endswith('\n'):
    s += '\n'
s += TEXT
open(NOTE, 'w', encoding='utf-8').write(s)
print('apply: appended round 13449 to %s' % NOTE)

# The index row counts the sections in the file, and no landing touches the index, so the round that appends a section is
# the only one that can raise the row. Count the headings here rather than writing a number by hand: the file is the truth.
sections = sum(1 for line in s.splitlines() if line.startswith('## '))
IDX = 'docs/lane-notes.md'
idx = open(IDX, encoding='utf-8').read()
row = '| [moments-notes-lyrics.md](lane-notes/moments-notes-lyrics.md) |'
lines = idx.splitlines(True)
hit = [i for i, line in enumerate(lines) if line.startswith(row)]
if len(hit) != 1:
    sys.exit('apply: the index row for moments-notes-lyrics.md is not where this round expects it (%d rows)' % len(hit))
cells = lines[hit[0]].split('|')
if len(cells) < 4:
    sys.exit('apply: the index row for moments-notes-lyrics.md does not have the shape this round expects')
was = cells[2].strip()
cells[2] = ' %d ' % sections
lines[hit[0]] = '|'.join(cells)
open(IDX, 'w', encoding='utf-8').write(''.join(lines))
print('apply: index row for moments-notes-lyrics.md %s -> %d' % (was, sections))
