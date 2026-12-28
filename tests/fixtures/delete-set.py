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
import subprocess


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
        if dropped:
            log('land: %s is not at %s, so there is nothing to delete and it is dropped from the plan - a name decided before '
                'the lock is a guess about a base that has moved' % (', '.join(dropped), str(base)[:8]))
    return carried
