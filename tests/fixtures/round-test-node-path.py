"""The round's own test can find the modules the landing resolved (round 16487, w13).

The landing resolves every node_modules directory it needs and exports NODE_PATH to its children - but one path handed the round's
tests `dict(os.environ)`, the raw process environment, instead of the landing's own. So a round re-applied on a new tip ran its test
with no NODE_PATH at all, and a guard that requires playwright died with MODULE_NOT_FOUND inside a landing that had just resolved
playwright for itself. w2 symlinked a node_modules directory outside the repo to get past it, which is a workaround for a lane to
carry and not a property of the landing.

The rule is here, a committed module, so the round's guard can prove it without importing scripts/land.py.
"""
import glob
import os


def with_node_path(env, root):
    """`env` with NODE_PATH naming every node_modules directory this box has, the caller's own first."""
    out = dict(env or {})
    dirs = []
    for d in (os.environ.get('VP_NODE_PATH'), os.path.join(root or '.', 'node_modules'),
              os.path.expanduser('~/node_modules'), '/tmp/pw/node_modules', '/downloads/pw/node_modules',
              '/tmp/vp-test-tools/node_modules'):
        if d and os.path.isdir(d):
            dirs.append(d)
    dirs += sorted(glob.glob('/tmp/*/node_modules'))
    dirs += [d for d in str(out.get('NODE_PATH') or '').split(':') if d]
    # The caller's own entries stay as they are - a lane that named a directory keeps it, whether or not this box has it - and the
    # directories the landing resolved are appended after them.
    seen = [d for d in str(out.get('NODE_PATH') or '').split(':') if d]
    for d in dirs:
        real = os.path.realpath(d)
        if real not in [os.path.realpath(x) for x in seen] and os.path.isdir(real):
            seen.append(real)
    if seen:
        out['NODE_PATH'] = ':'.join(seen)
    return out
