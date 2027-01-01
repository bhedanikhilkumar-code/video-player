"""Whether a path in --delete is really a deletion.

Round 16036 (w13), from w21's 16130: the plan's delete targets were made in one pass and the patch module was rebuilt on a moved base in
another, so the landing was refused for not declaring the deletion of a bundle the tree still carries, referenced and unchanged.
"""


def drop(present, tree_sha, base_sha):
    """True when the tree still carries this path with the base's own bytes - nothing is being removed, so the target is dropped.

    A path that is gone from the tree is the deletion the module must declare. A path that is present and changed is a change, not a deletion,
    and is left for the checks that know about changes. Only present-and-identical is provably nothing.
    """
    if not present:
        return False
    if not tree_sha or not base_sha:
        return False
    return str(tree_sha).strip().lower() == str(base_sha).strip().lower()
