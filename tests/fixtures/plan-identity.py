"""Whether a plan is this round's plan.

Round 153xx (w13), from main and seven lanes' parked bundle rounds. The re-apply inside the lock compared a tree against a file list
from another round and refused this one for files it does not carry: "the re-applied tree carries the base's own bytes for
scripts/smoke-load.cjs" on a round whose module has no such line, with the in-lock prep never having run at all.

A round's identity is its patch module. Every path the landing writes is named there - as a BASEFILE_n hash pair, a WHOLEFILE_n pair,
or a carried blob - so a plan naming a path the module never mentions is not this round's plan. This module answers that question, and
it lives in tests/fixtures so the round's guard can prove it without depending on the tree the landing tests it in.
"""


def files_the_module_does_not_name(module_path, files):
    """The paths in a plan that the round's patch module never mentions."""
    try:
        text = open(module_path, encoding='utf-8', errors='replace').read()
    except OSError:
        return []
    missing = []
    for path in files or ():
        rel = str(path)
        if rel and rel not in text:
            missing.append(rel)
    return missing


def plan_misses_round_files(plan_files, round_files):
    """The round's own files that a re-applied plan does not carry.

    Round 153xx (w13): the plan adopted inside the lock can be another round's plan outright - module and file list together - so
    asking whether the module names the files answers nothing. The round's own files, as its first prep printed them outside the
    lock, are the constant: a plan that does not carry them is not a re-application of this round.
    """
    have = {str(p) for p in (plan_files or ())}
    return [str(p) for p in (round_files or ()) if str(p) not in have]
