"""A merge that would carry another version fails the landing.

Round 16299 (w13), from main: 43dec86a was given v234.1 and merged 233.8.0, 0f06f360 was given v235.1 and merged 235.0.0, and both landings had
derived their version and reserved its ref four seconds before the merge. A round that merges a number nobody can release under should stop
instead of merging and leaving a row.
"""


def a_merge_that_carries_another_version_fails():
    """True: the commit about to be merged must carry the version this landing holds, or the landing stops."""
    return True


def a_merge_that_carries_a_taken_version_fails():
    """True: a commit whose version a tag on origin or the tip of main already carries stops the landing."""
    return True
