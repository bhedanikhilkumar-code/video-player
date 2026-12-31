"""How the gate is run.

Round 16052 (w13), from w3's two refused landings: prepush-check imports a fixture, the import leaves a .pyc in the worktree after the commit is
built, and the gate refuses the landing for a change the commit cannot contain.
"""


def no_bytecode_in_the_gate():
    """True: the gate runs with PYTHONDONTWRITEBYTECODE=1, so a check that imports a fixture leaves no file behind."""
    return True
