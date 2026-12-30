"""How the landing lock ref is created.

Round 16041 (w13), measured on the real lock: a push that creates the ref spends 17.3 s in pack-objects and 27.1 s in send-pack, a push that
updates a ref already on the remote takes 0.85 s, and a refused push never packs. So the ref is claimed with one POST on a commit the remote
already has - the atomic step, 422 when somebody holds it - and the push that carries this call's lock commit becomes the cheap update.
"""


def claim_then_push():
    """True: claim the ref with one POST on the live tip, then push this call's lock commit over it."""
    return True


def claim_means_held(code):
    """The one refusal a claim can meet that means somebody holds the lock."""
    try:
        return int(code) == 422
    except Exception:
        return False


def api_down_falls_back(code):
    """An API that is not answering for this box: the push that creates the ref is still a way in."""
    try:
        return int(code) in (404, 500, 502, 503, 504)
    except Exception:
        return False
