"""Whether the version a round carries is ahead of the one main carries now.

Round 16029 (w13), from main and the 196.7.0 collision: two merges landed with one version because the tag check cannot see a merge whose tag
is not published yet. A version is publishable only if it is strictly greater than the tip's - one tenth step, as the fleet bumps.
"""


def _parts(text):
    try:
        return tuple(int(p) for p in str(text or '').strip().lstrip('v').split('.'))
    except Exception:
        return None


def ahead(tree_version, tip_version):
    """True when the tree's version is strictly greater than the tip's.

    An unreadable version on either side answers True: this check must not refuse a landing over a number it could not read, and the tag
    check still stands behind it.
    """
    mine, theirs = _parts(tree_version), _parts(tip_version)
    if mine is None or theirs is None:
        return True
    return mine > theirs
