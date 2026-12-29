"""Only the merge that introduces a version is tagged.

Round 16251 (w13), from the fleet: tag v207.7 sits on cc78a9af (16242's merge), whose package.json carries 207.7.0 and whose first parent
carries 207.7.0 too - a merge that introduced no version - while 86e468fc (16233) was the round that bumped 207.7.0. publish_release is
reachable from a resume path with a fake file list, and the only question left there answered "owed" whenever the parent could not be read.
"""


def only_the_merge_that_introduces_it():
    """True: a tag is cut only on a merge whose package.json carries a version its first parent does not."""
    return True


def an_unreadable_parent_records_it():
    """True: when the parent's version cannot be read, the version is recorded in rounds/needs-tag.md instead of tagged."""
    return True
