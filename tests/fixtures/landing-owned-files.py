"""The files a landing writes itself, so a module's declaration for them is never a stale base.

Round 155xx (w13), from main and w12's docs-only rounds. Every landing writes its own row into rounds/NUMBERS.md inside the lock, from the
tip it commits on (merge_ledger_with_tip), and re-declares that file afterwards. The fleet lands every ten to thirty seconds, so any
declaration a prep wrote for the ledger describes a base that is already gone - and the check that refuses "writes rounds/NUMBERS.md from
a base that is not this tip" then refuses a docs round that is doing exactly what it is supposed to do.

The ledger is not the only such file, so the list is a rule rather than a constant in the checker: the landing owns what it writes.
"""
import os

OWNED = ('rounds/NUMBERS.md',)


def landing_owned(paths):
    """The subset of `paths` that the landing writes itself, normalised, because the caller compares against declarations."""
    owned = {os.path.normpath(p) for p in OWNED}
    return {os.path.normpath(str(p)) for p in (paths or ()) if os.path.normpath(str(p)) in owned}


def not_landing_owned(paths):
    """`paths` without the ones the landing writes itself."""
    owned = {os.path.normpath(p) for p in OWNED}
    return [p for p in (paths or ()) if os.path.normpath(str(p)) not in owned]
