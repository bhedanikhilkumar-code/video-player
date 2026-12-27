#!/usr/bin/env python3
"""Refuse a prep that cannot work, before it starts, and say which rule it breaks.

Round NUMBER (worker 4), from main and four preps that each cost a lane a fire tonight:

1. A round that touches index.html needs --with-load, and that does not fit one 116 s call - so the prep refuses to
   start such a round in a single-call shape instead of letting the gate discover it.
2. mkpatch must be handed every bundle the round deletes, or the gate refuses with an unauthored removal and the lane
   thinks its patch module is broken.
3. The bundle name comes from index.html, never from ls: a stray app-1 file in a worktree broke two preps today.

Usage: python3 scripts/prep-preflight.py --files index.html app-1.abcdef0123.js [--deleted app-1.old.js]
       [--with-load] [--base <sha>]

It prints one line per rule and exits non-zero on the first that would fail, so a prep dies here rather than twenty
seconds into a gate. A round that breaks none of them prints "prep preflight: ok".
"""

import argparse
import os
import re
import subprocess
import sys

BUNDLE = re.compile(r'app-\d+\.[0-9a-f]{10}\.js$')


def bundle_in_index(root='.'):
    """The bundle name index.html actually loads - the only name a round may use."""
    try:
        with open(os.path.join(root, 'index.html'), encoding='utf-8') as fh:
            body = fh.read()
    except OSError:
        return ''
    m = re.search(r'app-\d+\.[0-9a-f]{10}\.js', body)
    return m.group(0) if m else ''


def bundles_deleted(root='.', base=None):
    """Bundles the tree deletes against the base, which mkpatch has to be handed."""
    if not base:
        return []
    try:
        out = subprocess.run(['git', 'diff', '--name-only', '--diff-filter=D', base, '--'], cwd=root,
                             capture_output=True, text=True, timeout=20).stdout
    except (OSError, subprocess.SubprocessError):
        return []
    return [line.strip() for line in out.split('\n') if BUNDLE.search(line.strip() or '')]


def check(files, deleted, with_load, root='.', base=None):
    """The rules, in the order a prep hits them. Returns (ok, sentence)."""
    files = list(files or ())
    named_bundles = [f for f in files if BUNDLE.search(f)]
    real = bundle_in_index(root)
    if 'index.html' in files and not with_load:
        return False, ('this round touches index.html, which needs --with-load, and a --with-load round does not fit one '
                       '116 s call. Run it as the two-call shape (prep first, landing second) rather than starting a '
                       'landing that the gate will refuse twenty seconds in.')
    if named_bundles and real:
        stray = [b for b in named_bundles if os.path.basename(b) != real]
        if stray:
            return False, ('this round names the bundle %s, and index.html loads %s. The bundle name comes from index.html, '
                           'never from ls - a stray app-1 file in the worktree is what broke two preps today.'
                           % (', '.join(os.path.basename(b) for b in stray), real))
    missing = [b for b in bundles_deleted(root, base) if b not in files and b not in (deleted or [])]
    if missing:
        return False, ('this round deletes %s and mkpatch was not handed %s. The gate will refuse with an unauthored '
                       'removal and it will read like the patch module is broken; hand every deleted bundle to mkpatch.'
                       % (', '.join(missing), 'it' if len(missing) == 1 else 'them'))
    return True, 'prep preflight: ok'


def main(argv):
    ap = argparse.ArgumentParser(add_help=True)
    ap.add_argument('--files', nargs='*', default=[])
    ap.add_argument('--deleted', nargs='*', default=[])
    ap.add_argument('--with-load', action='store_true')
    ap.add_argument('--base')
    ap.add_argument('--root', default='.')
    a = ap.parse_args(argv)
    ok, why = check(a.files, a.deleted, a.with_load, root=a.root, base=a.base)
    print(why)
    return 0 if ok else 3


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
