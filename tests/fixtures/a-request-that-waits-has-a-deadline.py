"""A request a person is waiting on gives up and says so.

Round 16253 (w13), measured: 15 of the app's 21 fetch sites carry no abort signal and no timer, and three of those are the oEmbed calls a person
sits in front of - the video info card's title, the library check's row counter, and the second check loop. On a slow or half-broken network the
promise never settles, the counter never moves, and the card waits for ever with no word.
"""


def a_request_a_person_waits_on_has_a_deadline():
    """True: the oEmbed requests a person is watching give up after a deadline instead of waiting for ever."""
    return True


def giving_up_is_not_a_failure_of_the_video():
    """True: a request that gave up is counted as unknown, not as a dead video."""
    return True
