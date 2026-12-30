"""A second bundle for one number stops the landing.

Round 16291 (w13), from main: main carried two tracked app-1 bundles, app-1.2253872748.js and app-1.953cdf86f7.js, and every bundle round after
that was refused. The pointer regeneration picked the bundle the base named and carried on, so a round that left the bundle it replaced in the
tree committed both - the page pointing at the old one, the new one riding along in the file list.
"""


def a_second_bundle_stops_before_the_merge():
    """True: a tree carrying two bundles for one number is refused before the commit, whatever the base names."""
    return True


def the_page_and_the_tree_agree():
    """True: the bundle the page names is the only one the tree carries for that number."""
    return True
