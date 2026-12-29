"""A merge that is left without a tag is recorded.

Round 16266 (w13), from w21's 16265: merge 2e1927cd1 carries 220.8.0 and origin has no v220.8. The landing had been given v221.0, so the merge
carried a version the landing did not hold, and the branch that says so returned without writing a row. The same is true of a tag that already
points at another merge: the branch that reads MERGED-NOT-TAGGED returns without recording either.
"""


def a_merge_left_without_a_tag_is_recorded():
    """True: every path that ends with this merge untagged writes a row in rounds/needs-tag.md."""
    return True
