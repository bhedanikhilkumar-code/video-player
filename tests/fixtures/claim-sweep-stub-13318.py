"""A stand-in GitHub API for round 13318's claim sweep.

Round 13318 (w12). The sweep reads refs/claims/*, refs/heads/* and the log, then deletes the claims no lane can be holding.
This stub serves exactly those endpoints and records every call, so the guard can assert the negative that matters: a claim
with a commit, a claim with a branch and a claim at or above the floor are never deleted.

  VP_CLAIM_SWEEP_CLAIMS    JSON list of claim numbers (default ["12741", "12742", "13301"])
  VP_CLAIM_SWEEP_BRANCHES  JSON list of branch names (default ["w4/round-12741"])
  VP_CLAIM_SWEEP_LOG       where to write the call log
"""
import json
import os
import urllib.error

CALLS = []
STATE = {
    'claims': json.loads(os.environ.get('VP_CLAIM_SWEEP_CLAIMS') or '["12741", "12742", "13301"]'),
    'branches': json.loads(os.environ.get('VP_CLAIM_SWEEP_BRANCHES') or '["w4/round-12741"]'),
    'deleted': [],
}


def _log():
    path = os.environ.get('VP_CLAIM_SWEEP_LOG')
    if path:
        with open(path, 'w', encoding='utf-8') as fh:
            json.dump(CALLS, fh)


def api(method, path, body=None, tok=None, quiet=False):
    CALLS.append({'method': method, 'path': path, 'body': body})
    _log()
    if '/git/matching-refs/claims/' in path:
        return [{'ref': 'refs/claims/' + n, 'object': {'sha': 'c' * 40}}
                for n in STATE['claims'] if n not in STATE['deleted']]
    if '/git/matching-refs/heads/' in path:
        return [{'ref': 'refs/heads/' + b, 'object': {'sha': 'd' * 40}} for b in STATE['branches']]
    if '/git/refs/claims/' in path and method == 'DELETE':
        n = path.split('/git/refs/claims/')[-1]
        STATE['deleted'].append(n)
        return {}
    if '/git/ref/claims/' in path and method == 'GET':
        n = path.split('/git/ref/claims/')[-1]
        if n in STATE['deleted']:
            raise urllib.error.HTTPError(path, 404, 'Not Found', {}, None)
        return {'ref': 'refs/claims/' + n, 'object': {'sha': 'c' * 40}}
    return {}
