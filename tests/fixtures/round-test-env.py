"""The environment the round's own tests run in.

Round 155xx (w13), from main and the ordering item: a landing re-execs into origin/main's copy of land.py when the tree's copy
differs, so a guard that drives the CLI proved main's behaviour rather than the round's - and a tooling round could not guard its
own change at all. The round's own tests therefore run with VP_LAND_REEXEC=1: the copy in this tree is the one they prove.

The rule lives here, as a committed module, so a round's guard can import it and assert it without importing land.py - which
re-execs, reads a token and would make the guard depend on the tree it is run in.
"""


def round_test_env(env):
    """A copy of `env` that makes a landing the test drives run the copy of the tool in this tree.

    The caller's dict is not changed: the landing's own env is what every later child inherits, and a test is not allowed to
    rewrite it. An inherited value cannot survive either - a lane whose shell carries VP_LAND_REEXEC=0 must still have its round
    test prove the tree, or the test would pass against origin/main's behaviour and say nothing about the round.
    """
    out = dict(env or {})
    out['VP_LAND_REEXEC'] = '1'
    return out
