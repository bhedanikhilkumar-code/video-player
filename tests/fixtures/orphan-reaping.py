"""A landing reaps the children its guards leave behind.

Round 16246 (w13), from the box's own /proc: 115 zombies, every one of them parented to PID 1 (runch-agent), 45 chrome and 24 chrome_crashpad
among them. land.py waits for its own direct children, so those it can reap; a guard's browser is a grandchild, and once the guard exits it is
reparented to init - and this box's init does not reap, so it stays a zombie for the life of the box.
"""


def orphans_are_reaped_here():
    """True: this landing takes its descendants as its own children and reaps what its guards leave behind."""
    return True
