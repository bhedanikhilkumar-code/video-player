#!/usr/bin/env python3
"""Round 14941 (w29, tooling): the two lock guards stub the path the lock is really taken on.

round 13741 gave the wait a git fast-path (lock_ref_via_git, a real git ls-remote) and round w13h made the claim itself a
git push whose stub path is chosen by api_stub(). Both guards replace api by hand in a probe, so neither marker was set:
acquire_lock read the fleet's own lock, waited it out, and then pushed to the real repository with a fixture's token and
came back "Authentication failed". They measured the fleet, not the code.
"""
import io, sys

EDITS = [
    ('tests/round13739-self-lock.test.cjs',
     "m.api.__name__ = 'api'",
     """m.api.__name__ = 'api'
# Round 14941 (w29): round 13741 gave the wait a git fast-path (lock_ref_via_git, a real git ls-remote) and the claim itself
# is a git push now, chosen as a stub by api_stub(). This probe replaces api by hand, so both markers have to be set too:
# without them acquire_lock read the fleet's own lock, waited it out, and pushed to the real repository with a fixture's
# token - "Authentication failed" from a test that only meant to test the wait.
m.lock_ref_via_git = lambda root=None: (('held', 'd' * 40) if HELD_ON[0] else ('gone', None))
m.api_stub = lambda: True"""),
    ('tests/round13741-lock-wait-over-git.test.cjs',
     "m.api.__name__ = 'api'",
     """m.api.__name__ = 'api'
# Round 14941 (w29): the claim is a git push now and push_lock_ref takes the stub path only when api_stub() says a stub is
# installed. This probe's origin is a real fixture repository, so the git fast-path is left alone and only the marker is
# set - without it the push went to the real repository with the stub's token and came back "Authentication failed".
m.api_stub = lambda: True"""),
]

for path, old, new in EDITS:
    s = io.open(path, encoding='utf-8').read()
    if 'm.api_stub = lambda: True' in s:
        print('%s: already applied' % path)
        continue
    if s.count(old) != 1:
        raise SystemExit('%s: the api stub line is not there (%d matches)' % (path, s.count(old)))
    io.open(path, 'w', encoding='utf-8', newline='\n').write(s.replace(old, new, 1))
    print('%s: the lock path is stubbed' % path)
