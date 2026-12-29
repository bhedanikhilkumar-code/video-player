"""The full commit sha for whatever a lane typed.

Round 153xx (w13), from main and w4's abort: prepush-check compares `git rev-parse --verify "$REF^{commit}"` with the base it was handed,
as strings. A short sha on either side prints the same and never compares equal, so the gate says "the --ref given (70dbfb6a3) is not the
base the patch was applied on (70dbfb6a3)" - two identical strings in one sentence - and the round stops for a comparison that was never
about the tree.

scripts/prepush-check.sh is not this lane's file, so the normalisation happens on the side that hands it the value. This module lives in
tests/fixtures so the round's guard can prove it against a real repository.
"""
import subprocess


def full_commit(root, sha):
    """The full 40-character commit sha for a ref or a short sha, or the value unchanged when git cannot resolve it."""
    if not sha:
        return sha
    got = subprocess.run(['git', 'rev-parse', '--verify', '-q', '%s^{commit}' % sha],
                         cwd=root, capture_output=True, text=True)
    return (got.stdout or '').strip() or sha
