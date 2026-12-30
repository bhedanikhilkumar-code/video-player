#!/usr/bin/env python3
"""Round 13330 (w9): the lane note for editing a guard from an apply script rather than the worktree.

Found while landing 13293. The round had to change a shared guard (round11138's stand-in), and the first attempt edited the
guard file in the worktree. The prep then ran - fetch, reset --hard to the base, apply - and the reset silently restored the
tracked guard, so the gate ran against the unedited file and passed a tree that was not the one that had been tested. The
second attempt put the edit in the apply script, where the reset cannot reach it, and the same gate then proved the tree that
was actually going to be committed.

This is a documentation round: it changes no behaviour.
"""
import sys

NOTE = 'docs/lane-notes/launching.md'
INDEX = 'docs/lane-notes.md'

HEAD = '## Round 13330 (w9): a lane that edits a guard makes the edit in its apply script, not in the worktree'
TEXT = HEAD + """

A round sometimes has to change a guard that already exists - its stand-in has to answer a new endpoint, or its assertion has
to name a new sentence. The edit belongs in the round's apply script. It does not belong in the worktree, and the difference
is not style.

The prep runs before the gate and it starts with `git reset --hard` to the base the round is being rebuilt on. That reset
restores every tracked file the lane had edited by hand. The gate then runs on the restored tree, passes it, and the landing
reports a tree that is not the one the lane tested. Nothing says so: the reset is quiet, the gate is green, and the only
symptom is that the guard's new assertion never ran.

Found while landing 13293. Its first build edited `tests/round11138-a-resume-finishes-a-merged-landing.test.cjs` in the
worktree - the stand-in had to answer the package.json, tag and dispatch endpoints, and the guard had to assert the tag it
now owes. The prep's reset put the original file back, the gate ran against it, and the tree it approved had none of that
edit in it. The second build moved the same edit into `scripts/round-13293-tag-apply.py`, which the prep runs after the reset;
the gate then proved the tree that was going to be committed, and the guard went red first for the reason it was written for
before the edit made it green.

So: an edit to a tracked file that a round does not author from its apply script is an edit the prep will take away. If a
round must touch a guard, the guard's change goes in the apply script next to the round's own files, and the prep's `files`
line names it, so the plan and the tree agree.
"""

try:
    note = open(NOTE, encoding='utf-8').read()
except Exception:
    sys.exit('apply: %s is not there' % NOTE)
if HEAD not in note:
    open(NOTE, 'a', encoding='utf-8').write(('' if not note else '\n') + TEXT)

sections = sum(1 for line in open(NOTE, encoding='utf-8') if line.startswith('## '))
lines = open(INDEX, encoding='utf-8').read().split('\n')
for i, line in enumerate(lines):
    if 'lane-notes/launching.md' in line:
        parts = line.split('|')
        old = parts[2].strip()
        if old != str(sections):
            parts[2] = ' %d ' % sections
            lines[i] = '|'.join(parts)
            print('apply: index row for launching.md %s -> %d' % (old, sections))
        break
else:
    sys.exit('apply: the index row for launching.md is not in %s' % INDEX)
open(INDEX, 'w', encoding='utf-8').write('\n'.join(lines))
print('apply: the note section and its index row are in place')
