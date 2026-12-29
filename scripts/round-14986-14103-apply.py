#!/usr/bin/env python3
"""Round 14986 (w29, tooling): round14103's probe marks the stub, so the lock is claimed through it."""
import io, sys
PATH = 'tests/round14103-lock-wait-budget.test.cjs'
OLD = 'land.lock_ref_via_git = fake_git'
NEW = """land.lock_ref_via_git = fake_git
# Round 14986 (w29): the claim is a git push now and push_lock_ref takes the stub path only when api_stub() says a stub is
# installed. This probe replaces the API by hand, so the marker has to be set too - without it the push went to the real
# repository with the stub's token and the wait ended in a refusal instead of the free lock this case stages.
land.api_stub = lambda: True"""
s = io.open(PATH, encoding='utf-8').read()
if 'Round 14986' in s:
    print('round 14986: already applied'); sys.exit(0)
if s.count(OLD) != 1:
    raise SystemExit('round 14986: the git stub line is not there (%d matches)' % s.count(OLD))
io.open(PATH, 'w', encoding='utf-8', newline='\n').write(s.replace(OLD, NEW, 1))
print('round 14986: the probe marks its stub')
