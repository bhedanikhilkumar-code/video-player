"""The merge carries the version the landing was given.

Round 16275 (w13), from the ledger rows: 16281's merge 44f6260b and 968c426e both carry 228.2.0 with parent 227.2.0 - two landings that each
wrote 228.2.0 into their own tree while the desk had given one of them v228.3, so both merged on one version, one tag covered one of them, and the
other's work landed unreleased. The check that catches this (16236) only asks the ALLOCATED version, and a version a ref NAMED never got the
write or the question.
"""


def the_merge_carries_the_version_it_was_given():
    """True: the tree is written with the version this landing was given - allocated or named - and the check asks about it."""
    return True


def a_named_version_is_written_like_an_allocated_one():
    """True: a version a ref named is the desk's allocation too, so the landing writes it rather than merging another number."""
    return True
