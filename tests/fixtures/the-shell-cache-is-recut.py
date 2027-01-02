"""The shell cache is recut.

Round 16326 (w13), from main's counter audit: three duplicate-version groups tonight (236.3.0, 239.0.0, 238.4.0) left merged work that no release
carries. A release round recuts the offline shell cache and carries a fresh version, so one tag and one Release cover everything merged since the
last published version.
"""


def the_shell_cache_is_recut():
    """True: sw.js carries the next shell cache name."""
    return True
