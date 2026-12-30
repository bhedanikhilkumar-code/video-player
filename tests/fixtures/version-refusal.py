"""How a refused version ref is read.

Round 16045 (w13), from w19's three aborts: three numbers were refused with 422 and each time no ref was there afterwards. A collision leaves the
winner's ref behind, so an absent ref means the commit the ref names is not visible yet - and taking the next number only spends one.
"""


def read_the_ref_before_calling_it_a_collision():
    """True: look for the ref before deciding a 422 was somebody else's claim."""
    return True


def same_version_again_when_no_ref():
    """True: with no ref there, ask for the same version once more instead of spending the next one."""
    return True
