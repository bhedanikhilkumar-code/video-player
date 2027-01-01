"""The delete set a landing must carry, recomputed against the base it commits on.

Round 153xx (w13), from main and w11/w17's bundle aborts. "--delete" is read from the prep's output before the landing takes the
lock. The base moves while it waits, the re-apply retires the bundle the NEW base has, and the name the CLI carries is the one the
OLD base had: "app-1.a928f9faf5.js is declared absent, but the commit does not carry its deletion (it is in neither --files nor
--delete)". The file list has the same shape from the other side: land.py drops a path that is not on disk from --files, so a
deleted bundle named only there is never carried either.

The module is the only thing that knows what the round retires, and it says so by declaration: WHOLEFILE_n = "<path> <base sha256>
absent". This module reads those declarations, unions them with --delete, and keeps only the paths the base being committed
actually has. It is a plain module so the landing and its guard can both run it: the guard proves the behaviour against a real
git repository, and the landing uses the same code, so what the guard proves is what the landing does.
"""
import ast
import hashlib
import os
import re
import subprocess


BUNDLE = re.compile(r'^app-\d+\.[0-9a-f]{6,}\.js$')
BUNDLE_IN_TEXT = re.compile(r'app-\d+\.[0-9a-f]{6,}\.js')


def unreferenced_bundles(root, base):
    """The bundles the base carries and the tree's page no longer names, when this tree carries a new bundle of its own.

    A relink writes app-1.<new>.js and rewrites index.html to name it. The bundle the base had is then dead weight, and a re-apply
    onto a base that has moved leaves the dead one in the tree: nothing declares it absent, so nothing retires it, and the commit
    carries a bundle no page names (w6's ad96497b carried two). Only a round that really did write a new bundle can retire the old
    ones, so a landing that touches no bundle is never handed a deletion it did not ask for.
    """
    def named(text):
        return set(BUNDLE_IN_TEXT.findall(text or ''))

    def listing(rev):
        got = subprocess.run(['git', 'ls-tree', '--name-only', rev], cwd=root, capture_output=True)
        if got.returncode != 0:
            return set()
        return {p for p in got.stdout.decode('utf-8', 'replace').split() if BUNDLE.match(p)}

    at_base = listing(base)
    if not at_base:
        return []
    in_tree = sorted(p for p in os.listdir(root) if BUNDLE.match(p))
    if not [p for p in in_tree if p not in at_base]:
        return []
    page = os.path.join(root, 'index.html')
    if os.path.exists(page):
        html = open(page, encoding='utf-8', errors='replace').read()
    else:
        got = subprocess.run(['git', 'show', '%s:index.html' % base], cwd=root, capture_output=True)
        html = got.stdout.decode('utf-8', 'replace') if got.returncode == 0 else ''
    live = named(html)
    return sorted(p for p in at_base if p not in live)


def declared_absent(patch_paths):
    """The paths a patch module declares as gone: WHOLEFILE_n = "<path> <base sha256> absent"."""
    out = set()
    for path in patch_paths or ():
        try:
            tree = ast.parse(open(path, encoding='utf-8').read())
        except Exception:
            continue
        for node in tree.body:
            if not isinstance(node, ast.Assign) or not isinstance(node.value, ast.Constant):
                continue
            for target in node.targets:
                if isinstance(target, ast.Name) and target.id.startswith('WHOLEFILE_'):
                    parts = str(node.value.value or '').split()
                    if len(parts) == 3 and parts[2] == 'absent':
                        out.add(parts[0])
    return out


def sha_of_blob(root, base, path):
    """The blob hash of a path in a commit, or None when that commit does not have it."""
    got = subprocess.run(['git', 'cat-file', 'blob', '%s:%s' % (base, path)], cwd=root, capture_output=True)
    if got.returncode != 0:
        return None
    return hashlib.sha256(got.stdout).hexdigest()


def carry_declared_deletions(root, base, patch_paths, delete=(), say=True, log=None):
    """The delete list this landing must carry, recomputed against the base it commits on.

    A declared-absent path the base has is carried even when the plan never named it, because a declaration is a change only
    when the commit carries it. A name the base never had is dropped rather than carried, because a name decided before the lock
    is a guess about a base that has moved.
    """
    say = say and log is not None
    wanted = {os.path.normpath(p) for p in (delete or ())}
    named = set(wanted)
    wanted |= {os.path.normpath(p) for p in declared_absent(patch_paths)}
    # Round 155xx (w13), from main and w6's ad96497b: a relink leaves the base's bundle behind, and nothing declared it absent, so
    # nothing retired it and the commit carried a bundle no page names. The stale ones join the list here.
    stale = [p for p in unreferenced_bundles(root, base) if os.path.normpath(p) not in wanted]
    wanted |= {os.path.normpath(p) for p in stale}
    carried, dropped = [], []
    for path in sorted(wanted):
        if sha_of_blob(root, base, path) is None:
            dropped.append(path)
        else:
            carried.append(path)
    if say:
        added = [p for p in carried if p not in named]
        if added:
            log('land: %s declared absent and present at %s, so the deletion is carried even though the plan did not name it - a '
                'declaration is a change only when the commit carries it' % (', '.join(added), str(base)[:8]))
        if stale:
            log('land: %s is a bundle %s carries and the page no longer names, so this round retires it - a re-apply leaves the '
                'old one in the tree and nothing else declares it absent' % (', '.join(sorted(stale)), str(base)[:8]))
        if dropped:
            log('land: %s is not at %s, so there is nothing to delete and it is dropped from the plan - a name decided before '
                'the lock is a guess about a base that has moved' % (', '.join(dropped), str(base)[:8]))
    return carried
