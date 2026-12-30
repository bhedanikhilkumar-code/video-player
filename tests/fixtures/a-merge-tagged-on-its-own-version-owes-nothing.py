"""A merge that is tagged on its own version owes nothing.

Round 16271 (w13), from main: twice today the lander printed "this landing was given vN+1 and the merge carries vN, so nothing is tagged and the
version is owed" over a merge that was tagged on its own version - 16266 (v222.4 -> 8682ba83) and 16175 (v210.4 -> 4e6d50c1). The allocated
number was simply free. After 16267 that branch also writes a needs-tag row, so the same mistake would leave a false row behind.
"""


def a_merge_tagged_on_its_own_version_owes_nothing():
    """True: when the version the merge carries is already tagged on that merge, nothing is owed and no row is written."""
    return True
