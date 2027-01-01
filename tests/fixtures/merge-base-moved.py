"""What a landing does when origin/main moved between the branch push and the merge call.

Round 155xx (w13), from main and w2's four 405s. The branch ref is force-updated after a re-apply, so a refused merge is not a stale branch
ref: it is the base moving between that push and the merge, and main renames the bundle every thirty seconds. GitHub can still report the
pull request clean while the merge is refused, and the handler then stops with "not conflicted" - so the question is asked BEFORE the merge,
of the base itself, and a moved base is answered the way a conflict is: re-apply onto it, push, and merge again.
"""


def merge_decision(main_now, base, has_prep, attempts_left):
    """'merge' when the base is still the one this landing built on, 'retry' when a re-apply can fix it, 'stop' when it cannot.

    An unreadable main is not evidence that it moved, so it merges. A base that is still the base is a merge, whatever the attempts left.
    A moved base with no --prep cannot be re-applied by this script, and one with no attempts left is a lane spinning rather than a lane
    landing.
    """
    now = str(main_now or '').strip().lower()
    built = str(base or '').strip().lower()
    if not now or not built or now == built:
        return 'merge'
    if not has_prep:
        return 'stop'
    if attempts_left is None or attempts_left <= 0:
        return 'stop'
    return 'retry'
