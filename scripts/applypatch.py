#!/usr/bin/env python3
"""Apply a round's patch, plain first and --3way second, and put the tree back when it conflicts.

A prep that calls `git apply` directly loses its window whenever the base moved: the patch demands the context match
line for line, so a file that grew a function above the hunk refuses a change that is still perfectly applicable.
`git apply --3way` reads the blob hashes recorded in the patch and merges instead, which turns most of those refusals
into a landing and leaves a genuine conflict failing honestly.

The restore is the part that matters. A --3way that conflicts is NOT a no-op: it writes conflict markers into the file
and leaves the index in a UU state, so a prep that inherits that tree fails somewhere later, in a way nobody can read.
This restores every path the patch names to the tree it was handed, and then refuses.

Usage, from a prep, with the repo root as the working directory:

    python3 scripts/applypatch.py /tmp/round-N.patch

Exit 0 with one of these lines on stdout:
    applypatch: applied plainly <patch>
    applypatch: applied with --3way onto a moved base <patch>
Exit 1 with git's own sentence when it conflicts, after restoring the paths.
"""
import os
import re
import subprocess
import sys


def git(*args, **kw):
    return subprocess.run(['git'] + list(args), capture_output=True, text=True, **kw)


def paths_in(patch):
    """Every path the patch names, in the order it names them, without duplicates."""
    try:
        body = open(patch, encoding='utf-8', errors='replace').read()
    except OSError:
        return []
    seen = []
    for m in re.finditer(r'^diff --git a/(\S+) b/(\S+)$', body, re.M):
        for path in (m.group(1), m.group(2)):
            if path not in seen:
                seen.append(path)
    return seen


def restore(paths, before):
    """Put back what a conflicted --3way changed, and clear the index state it left."""
    for path in paths:
        if path in before:
            git('checkout', '-q', 'HEAD', '--', path)
            git('reset', '-q', 'HEAD', '--', path)
        else:
            if os.path.exists(path):
                os.remove(path)
            git('reset', '-q', 'HEAD', '--', path)
    # a conflicted merge leaves an unmerged index entry even after the file is back; this clears any that remain
    for path in paths:
        git('reset', '-q', 'HEAD', '--', path)


def missing_preimage(patch):
    """The blobs the patch says it was made from that this clone does not have.

    git apply --3way merges against the pre-image blob the patch records. When that blob is absent - a patch made from a
    working tree that was never committed - git does not merge: it prints "Falling back to direct application..." and
    applies the post-image as-is. That fallback can overwrite a line another lane changed in the same place, silently,
    with every test green. So a patch without its pre-image is refused rather than retried.
    """
    try:
        body = open(patch, encoding='utf-8', errors='replace').read()
    except OSError:
        return []
    gone = []
    for m in re.finditer(r'^index ([0-9a-f]{7,40})\.\.([0-9a-f]{7,40})', body, re.M):
        old = m.group(1)
        if set(old) == {'0'}:
            continue  # a new file: the pre-image is the null blob, not a fallback
        if len(old) >= 40 and git('cat-file', '-e', old).returncode != 0:
            gone.append(old)
        elif len(old) < 40:
            # an abbreviated hash cannot be tested directly; git apply resolves it the same way, so ask git
            if git('rev-parse', '--verify', '--quiet', old + '^{blob}').returncode != 0:
                gone.append(old)
    return gone


def main():
    if len(sys.argv) < 2:
        sys.stderr.write('applypatch: name the patch to apply\n')
        return 2
    patch = sys.argv[1]
    if not os.path.exists(patch):
        sys.stderr.write('applypatch: the patch is not at %s\n' % patch)
        return 2
    hint = os.environ.get('VP_APPLY_3WAY')
    paths = paths_in(patch)
    before = set(p for p in paths if git('cat-file', '-e', 'HEAD:' + p).returncode == 0)

    plain = git('apply', patch)
    if plain.returncode == 0:
        print('applypatch: applied plainly %s' % patch)
        return 0

    gone = missing_preimage(patch)
    if gone:
        restore(paths, before)
        sys.stderr.write('applypatch: this patch was made from a blob this clone does not have (%s), so --3way would '
                         'fall back to direct application and could overwrite a line another lane changed in the same '
                         'place. Refused rather than retried: regenerate the patch against the committed blob, or '
                         'apply the change by anchor.\n' % ', '.join(gone[:2]))
        return 1

    three = git('apply', '--3way', patch)
    if three.returncode == 0:
        print('applypatch: applied with --3way onto a moved base %s%s'
              % (patch, ' (retry allowed by VP_APPLY_3WAY=1)' if hint == '1' else ''))
        return 0

    restore(paths, before)
    sentence = (three.stdout + three.stderr).strip().splitlines()
    sys.stderr.write('applypatch: %s\n' % ('; '.join(sentence[-3:]) or 'git apply --3way refused it'))
    sys.stderr.write('applypatch: the paths the patch names are back at the tree this was handed, so the next prep '
                     'starts from a clean one\n')
    return 1


if __name__ == '__main__':
    sys.exit(main())
