#!/usr/bin/env python3
"""Refuse a tree whose scripts/bundles.manifest is not the base's and is not committed by this round.

Round 11797 (worker 4), from main: the manifest records the bytes this tree shipped, and it is only honest if it is committed
with the bundle it describes. A relink rewrites it (scripts/vp-relink.cjs does that itself), so a bundle round that does not name
it commits a tree whose manifest still names the previous bundle - and the next lane's gate fails on a mismatch that is not
theirs. That is the same class as a change that commits as "no change": cheaper to refuse here than to leave it for the next lane.

    python3 scripts/check-manifest-declared.py --base <ref> --files <the paths this round commits>

Exit 0 when the manifest matches the base or is among the declared files; 1 with the remedy when it does not; 2 bad arguments.
"""
import argparse
import os
import subprocess
import sys

MANIFEST = 'scripts/bundles.manifest'


def base_bytes(ref):
    run = subprocess.run(['git', 'show', '%s:%s' % (ref, MANIFEST)], capture_output=True)
    if run.returncode != 0:
        return None
    return run.stdout


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--base', required=True, help='the ref the round was written against')
    ap.add_argument('--files', nargs='*', default=[], help='the paths this round commits')
    args = ap.parse_args()
    if not os.path.exists(MANIFEST):
        return 0
    here = open(MANIFEST, 'rb').read()
    there = base_bytes(args.base)
    if there is not None and here == there:
        return 0
    if MANIFEST in args.files:
        return 0
    print('the tree\'s %s does not match %s and this round does not commit it, so main would keep the manifest of the previous '
          'bundle and the next lane\'s gate would fail on a mismatch that is not theirs. Add %s to --files and declare '
          'WHOLEFILE_n = "%s <sha256 on %s> <sha256 of the file here>". A relink writes the manifest for you: node '
          'scripts/vp-relink.cjs app-<n>.<10 hex>.js. If the change is not yours, put it back with git checkout -- %s.'
          % (MANIFEST, args.base[:8], MANIFEST, MANIFEST, args.base[:8], MANIFEST))
    return 1


if __name__ == '__main__':
    sys.exit(main())
