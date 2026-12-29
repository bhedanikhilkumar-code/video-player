"""What a refused merge means, read from the body GitHub sends with the refusal.

Round 155xx (w13), from main and w24's four PRs. A 405 from the merge API is not one condition: the body says which. "Base branch was
modified" is main moving under the landing, and the answer is to re-apply onto the new base and merge the SAME pull request. "Pull Request
is not mergeable" is a conflict, and the answer is the same. Checks pending is a wait. The handler used to treat every 405 as a conflict,
close the pull request and let the lane open a new one - which met the same 405 four times.
"""


def refusal_decision(detail, has_prep, attempts_left):
    """'retry', 'wait', or '' when the body says nothing decisive and the pull request's own state must decide.

    An empty answer is not a verdict: the caller keeps the decision it would have made. A retry needs a --prep to re-apply with and an
    attempt left, because a lane that keeps re-applying against a main that moves every thirty seconds is spinning, not landing.
    """
    text = str(detail or '').lower()
    can_retry = bool(has_prep) and (attempts_left or 0) > 0
    if 'base branch was modified' in text or 'base branch changed' in text:
        return 'retry' if can_retry else 'stop'
    if 'not mergeable' in text or 'merge conflict' in text or 'conflicts' in text:
        return 'retry' if can_retry else 'stop'
    if 'check' in text and ('pending' in text or 'in progress' in text or 'not completed' in text
                            or 'waiting' in text or 'queued' in text):
        return 'wait'
    return ''
