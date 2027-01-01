#!/usr/bin/env python3
"""Refuse a bundle whose bytes moved without the shell cache version moving with it.

Round w13, from main: the bundle's name is going stable, and the name is what used to carry the fact that its bytes changed - a returning
device asks for the same URL, so a changed bundle under an unchanged name is a fix that ships and never reaches the device that cached the
old one. scripts/bundles.manifest stood in for that, and the manifest is becoming a build artefact, so the check it was standing in for
lives here: a stable bundle whose bytes differ from the base requires sw.js's vp-shell-v<N> to differ from the base's in the same tree.

    python3 scripts/check-bundle-cache-bust.py [--base origin/main]

Exit 0 when every stable bundle matches the base or the cache version moved; 1 with the remedy when it did not; 2 bad arguments.
"""
import argparse
import os
import re
import subprocess
import sys

SHELL = 'sw.js'
STABLE = re.compile(r'^app-\d+\.js$')


def from_base(ref, path):
    run = subprocess.run(['git', 'show', '%s:%s' % (ref, path)], capture_output=True)
    return run.stdout if run.returncode == 0 else None


def cache_version(blob):
    m = re.search(rb'vp-shell-v(\d+)', blob or b'')
    return int(m.group(1)) if m else None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--base', default=os.environ.get('VP_BUNDLE_BASE') or 'origin/main')
    args = ap.parse_args()
    here_sw = open(SHELL, 'rb').read() if os.path.exists(SHELL) else b''
    base_sw = from_base(args.base, SHELL)
    if base_sw is None:
        print('check-bundle-cache-bust: %s has no %s to compare against, so there is nothing to refuse' % (args.base, SHELL))
        return 0
    changed = []
    for name in sorted(os.listdir('.')):
        if not STABLE.match(name):
            continue
        base = from_base(args.base, name)
        if base is None:
            continue
        if open(name, 'rb').read() != base:
            changed.append(name)
    if not changed:
        print('check-bundle-cache-bust: every stable bundle matches %s, so nothing needs a cache bump' % args.base)
        return 0
    here_v, base_v = cache_version(here_sw), cache_version(base_sw)
    if here_v is not None and base_v is not None and here_v > base_v:
        print('check-bundle-cache-bust: %s changed and the shell cache moved v%d -> v%d, so a device that cached the old bytes asks again'
              % (', '.join(changed), base_v, here_v))
        return 0
    print('check-bundle-cache-bust: %s changed and %s still says %s - a returning device keeps the bytes it cached under that name, so the '
          'change ships and never reaches it. Bump vp-shell-v%d to vp-shell-v%d in %s and commit it with the bundle.'
          % (', '.join(changed), SHELL,
             ('vp-shell-v%d' % here_v) if here_v is not None else 'no vp-shell-v version',
             here_v if here_v is not None else 0, (here_v + 1) if here_v is not None else 1, SHELL), file=sys.stderr)
    return 1


if __name__ == '__main__':
    sys.exit(main())
