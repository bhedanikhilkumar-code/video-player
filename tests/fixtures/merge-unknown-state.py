"""What a landing does while GitHub has not computed the pull request's mergeable state.

Round 155xx (w13), from main and w24's six pull requests. GitHub computes `mergeable` asynchronously after a push, and it is null until it
has. A landing that pushes and merges immediately gets a 405 with that null state, asked twice four seconds apart, and then took the branch
that treats an unsettled pull request as one it may close - so the lane opened a new pull request and met the same 405. w24 lost four rounds
and six pull requests that way.

The state is polled with a growing pause, and a pull request whose state is still unsettled is left open: a wait costs eleven seconds, a
closed pull request costs a lane its round.
"""

DELAYS = (1, 2, 3, 5)


def poll_delays():
    """The pauses between reads, in seconds - about eleven seconds in total."""
    return list(DELAYS)


def closes_on_unknown():
    """Whether an unsettled pull request may be closed. It may not: unsettled is not conflicted."""
    return False
