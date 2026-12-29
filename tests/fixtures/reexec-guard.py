"""Whether a landing must run the copy of land.py it was given.

Round 153xx (w13), from main: a landing re-execs into origin/main's copy of land.py whenever its own copy differs, which is right for a
lane running a stale tool - and wrong for the round that is changing that tool. Measured on rounds 15438 and 15455: the prep applied the
round's changes to scripts/land.py, and the landing then re-exec'd into main's copy, so every change the round made was invisible at the
point it mattered, and the round aborted for reasons that belonged to the copy that ran instead. A trace placed on the aborting line did
not print once, which is what settled it.

A round whose own file list carries scripts/land.py is the round that owns this tool: it must run the copy it prepared.
"""


def round_patches_land_py(argv):
    """Whether this invocation names scripts/land.py among the files it lands."""
    for arg in list(argv or ()):
        if str(arg) == 'scripts/land.py':
            return True
    return False
