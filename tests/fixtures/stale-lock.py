"""What a heartbeat must say about its holder, and when a wait may ask whether a lock is dead.

Round 16030 (w13), measured on the real lock: a lock ref naming a holder that does not exist survived a forty-four second take with the stale
threshold set to six seconds. The beat rewrote the message without the pid, so the lock stopped saying who held it, and the wait's fast path
never asked the abandonment rule at all.
"""


def beat_message(stamp, lane, units, pid, run):
    """The same shape the take writes: a hold that loses its pid cannot be told from a dead one."""
    return 'land lock %s by %s unit %s pid %d run %s' % (stamp, lane, units or 'all', int(pid), run)


def same_identity(take_message, beat_message_text):
    """Whether a beat still names the holder the take named - lane, pid and run."""
    def parts(text):
        text = str(text or '')
        lane = text.split(' by ', 1)[1].split(' unit ', 1)[0].split(' pid ', 1)[0].strip() if ' by ' in text else ''
        pid = None
        if ' pid ' in text:
            raw = text.split(' pid ', 1)[1].strip().split(' ')[0]
            pid = int(raw) if raw.isdigit() else None
        run = text.split(' run ', 1)[1].strip().split(' ')[0] if ' run ' in text else ''
        return lane, pid, run
    return parts(take_message) == parts(beat_message_text)


def break_due(age, dead_after, since_last_try, beat):
    """Whether to ask the abandonment rule now: the hold is old enough to be dead, and it was not asked inside one beat."""
    try:
        age = float(age)
        dead_after = float(dead_after)
        since_last_try = float(since_last_try)
        beat = float(beat)
    except Exception:
        return False
    if age < dead_after:
        return False
    return since_last_try >= beat
