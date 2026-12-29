"""What a wait does after it clears a lock, and when it backs off.

Round 16038 (w13), measured on the real lock: after the wait broke a dead holder's ref, the loop's cached git answer still said the ref was there,
so it slept and asked again for 29 s while the fleet waited behind a lock nobody held. The ref is gone by this call's own hand, so the poll is
skipped and the create is tried at once; only a failed create goes back to waiting, which is what keeps a live holder's case from spinning.
"""


def skip_poll_after_break():
    """True: a lock this call just cleared is not one to poll for again."""
    return True


def backoff_after(failed_creates):
    """Seconds to sleep after a create that was refused: none for the first, then the normal poll."""
    try:
        failed = int(failed_creates)
    except Exception:
        return None
    if failed <= 0:
        return 0
    return None


def may_clear(pid_alive, age, dead_after):
    """A live pid on this box is never cleared, whatever its stamp says."""
    if pid_alive:
        return False
    try:
        return float(age) >= float(dead_after)
    except Exception:
        return False
