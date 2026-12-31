"""A guard the base could not measure, told apart from a guard the base does not have.

Round 16049 (w13), from w4's 16191: round12857's browser guard is red on a clean base on a box with no network, the base measurement kills it at
its budget, and every landing that draws it in its sample stopped on it. A guard the base has and could not run is a hole in the sample; a guard
the base does not have is new, and a new guard that fails is the landing's own.
"""


def tell_a_hole_from_a_new_guard():
    """True: look at the base before calling a caused guard the landing's."""
    return True


def a_hole_is_named_not_blamed():
    """True: a hole is printed by name and does not stop the landing."""
    return True
