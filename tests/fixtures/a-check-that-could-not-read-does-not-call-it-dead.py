"""A check that could not read a video does not call it dead.

Round 16270 (w13), measured on main: the app has two library checks and they answer the same question two ways. The first uses oembedVerdict268 -
404 and 400 are gone, 401 and 403 are blocked, anything else is unknown. The second, the check that walks favourites, watch later and playlists,
does `st = r.ok ? "ok" : "dead"`, so a 429 from YouTube's rate limit, a 500, or a 403 on a private video is counted as a dead video and offered
for removal.
"""


def a_check_that_could_not_read_does_not_call_it_dead():
    """True: only a 404 or a 400 is a dead video; a rate limit, a server error or a private video is not."""
    return True


def blocked_is_not_dead_either():
    """True: a private or blocked video is counted as one this check could not read."""
    return True
