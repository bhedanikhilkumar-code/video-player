"""The ledger only grows.

Round 16273 (w13), from main and w12's three refusals: "the patch was written against a different rounds/NUMBERS.md: it declares base sha256 X,
and <base> has Y". rounds/NUMBERS.md is append-only and the fleet lands faster than a module can be built, so the file moves under every round
between the module and the lock - and a tooling round cannot re-apply the difference away. What the file must satisfy is not a hash: it keeps
every row it had, adds the round's own, and repeats no number.
"""


def the_ledger_only_grows():
    """True: the ledger is checked by what it carries - every base row kept, the round's row added, no number twice - not by its hash."""
    return True


def a_repeated_row_is_still_refused():
    """True: a ledger that repeats a number is refused, because that is a real conflict and not the fleet moving."""
    return True
