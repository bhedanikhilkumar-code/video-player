"""What a refused ref create says.

Round 16047 (w13), from w19's five aborts: every ref create asks api() for quiet, so the body that names the cause of a 422 - "already exists"
against "Object does not exist" - was read and thrown away, and five landings were lost without it.
"""


def print_it_whatever_was_asked():
    """True: a refused ref create is printed even when the caller asked for quiet."""
    return True


def read_the_pair():
    """True: the ref and the commit it names are printed beside the body."""
    return True
