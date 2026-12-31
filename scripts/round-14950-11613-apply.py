#!/usr/bin/env python3
"""Round 14950 (w29, tooling): round11613 reads the signature acquire_lock has now."""
import io, sys
PATH = 'tests/round11613-the-abandoned-branch-has-its-root.test.cjs'
OLD = """assert.ok(/def acquire_lock\\(tok, lane, root='\\.', units=None\\)/.test(src), 'acquire_lock takes the repo root it needs, rather than reaching for a name that is not in scope');"""
NEW = """// Round 14950 (w29): the signature gained the wait a landing may be given (round w13's lock wait), so the rule is asserted
// against the signature as it stands: the root is still a parameter, and nothing here reaches for a name from main().
assert.ok(/def acquire_lock\\(tok, lane, root='\\.', units=None(?:, wait=None)?\\)/.test(src), 'acquire_lock takes the repo root it needs, rather than reaching for a name that is not in scope');"""
s = io.open(PATH, encoding='utf-8').read()
if 'Round 14950' in s:
    print('round 14950: already applied'); sys.exit(0)
if s.count(OLD) != 1:
    raise SystemExit('round 14950: the signature assertion is not there (%d matches)' % s.count(OLD))
io.open(PATH, 'w', encoding='utf-8', newline='\n').write(s.replace(OLD, NEW))
print('round 14950: the signature is read as it stands')
