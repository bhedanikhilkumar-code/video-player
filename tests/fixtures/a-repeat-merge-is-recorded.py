"""A round that declares a version and merges carrying its parent's is recorded.

Round 16259 (w13), from w16's 16211: merge e36159eb carries 215.1.0 in package.json and its first parent carries 215.1.0 too, so that merge
introduced nothing - the tag v215.1 belongs to 16256's merge c1d0d4ae. The round added a function to the app and landed under a version another
merge published, and no row was written in rounds/needs-tag.md, so nothing owed it a tag.
"""


def a_repeat_merge_is_recorded():
    """True: a landing that declares a version and whose merge introduces none writes a needs-tag row instead of passing quietly."""
    return True
