#!/usr/bin/env python3
"""Round NUM (w14): the stand-in API answers the base version the guard's fixture actually carries.

Measured on origin/main `b3aa13442` (and on the same tree with this round reverted): tests/round12708-two-bundle-rounds-
stack-without-lying.test.cjs fails in 1.4 s with "a stack of two bundle rounds should land" and the landing's own exit 7.
The landing's message is the cause:

    ABORT: the round would publish 36.3.0, and origin/main already carries 44.4.0 - a round landed with this version
    while this one was preparing ...

The fixture pushes a package.json of 36.2.0 and the landing allocates 36.3.0 from it. The stand-in answered
/contents/package.json for origin/main with a hardcoded 44.4.0 (STATE['base_version'] was never set by anything), so
the landing's own duplicate-version rule - a round must not publish a version origin/main already carries - refused a
landing that is in fact fine. The guard has been red on main ever since that rule landed.

Two lines, no behaviour change for any other guard: the stand-in takes the base version from
VP_LAND_API_STUB_BASE_VERSION when a guard sets it, keeps 44.4.0 when none does, and round 12708 sets its fixture's
own 36.2.0.
"""
import io
import os
import re
import sys

NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')

A_STUB = "        carried = (STATE.get('base_version') or '44.4.0') if not os.environ.get('VP_LAND_API_STUB_SAME_VERSION') else released"
N_STUB = ("        # Round %s (w14): a guard whose fixture carries its own version was answered 44.4.0 here, so the\n"
          "        # landing refused it as a duplicate of a version main already carries. The base version is the\n"
          "        # guard's to state; with none stated the stand-in answers what it always did.\n"
          "        carried = (os.environ.get('VP_LAND_API_STUB_BASE_VERSION') or STATE.get('base_version') or '44.4.0') "
          "if not os.environ.get('VP_LAND_API_STUB_SAME_VERSION') else released") % NUM

A_ENV = """    env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1', VP_CALL_BUDGET: '900', VP_LAND_REEXEC: '1',
      VP_LAND_API_STUB: STUB, VP_LAND_API_STUB_MAIN: s.base, VP_LAND_API_STUB_LOG: s.log },"""
N_ENV = """    env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1', VP_CALL_BUDGET: '900', VP_LAND_REEXEC: '1',
      VP_LAND_API_STUB: STUB, VP_LAND_API_STUB_MAIN: s.base, VP_LAND_API_STUB_LOG: s.log,
      // Round %s (w14): this fixture's package.json is 36.2.0, so the stand-in answers 36.2.0 for origin/main too.
      // Without it the landing compared its 36.3.0 against the stand-in's hardcoded 44.4.0 and refused the stack.
      VP_LAND_API_STUB_BASE_VERSION: '36.2.0' },""" % NUM


def read(p):
    return io.open(p, encoding='utf-8').read()


def write(p, t):
    io.open(p, 'w', encoding='utf-8', newline='\n').write(t)


if __name__ == '__main__':
    if not re.match(r'^\d+$', NUM):
        raise SystemExit('round %s: set VP_NUM to the claimed number' % NUM)
    for path, anchor, new, name in (
            ('tests/fixtures/land-api-stub.py', A_STUB, N_STUB, 'stand-in base version'),
            ('tests/round12708-two-bundle-rounds-stack-without-lying.test.cjs', A_ENV, N_ENV, 'round 12708 env')):
        s = read(path)
        if s.count(anchor) != 1:
            raise SystemExit('round %s: the %s anchor appears %d times' % (NUM, name, s.count(anchor)))
        write(path, s.replace(anchor, new, 1))
    print('round %s: stand-in and round 12708 patched' % NUM)
