"""A stand-in GitHub API for round 13295's sweep guard.

Round 13295 (w12). The sweep reads refs/versions/*, decides which of them are litter, deletes those through the API and reads
each one back. This stub serves exactly those endpoints and records every call, so the guard can assert the negative that
matters: nothing under refs/tags/ or refs/claims/ is ever touched.

  VP_SWEEP_VERSIONS  JSON list of version names under refs/versions/* (default v1.0, v1.2, v9.9)
  VP_SWEEP_LOG       where to write the call log
"""
import json
import os
import urllib.error

CALLS = []
STATE = {'versions': json.loads(os.environ.get('VP_SWEEP_VERSIONS') or '["v1.0", "v1.2", "v9.9"]'),
         'deleted': []}


def _log():
    path = os.environ.get('VP_SWEEP_LOG')
    if path:
        with open(path, 'w', encoding='utf-8') as fh:
            json.dump(CALLS, fh)


def api(method, path, body=None, tok=None, quiet=False):
    CALLS.append({'method': method, 'path': path, 'body': body})
    _log()
    if '/git/matching-refs/versions' in path:
        return [{'ref': 'refs/versions/' + v, 'object': {'sha': 'f' * 40}} for v in STATE['versions']
                if v not in STATE['deleted']]
    if '/git/matching-refs/tags' in path:
        return [{'ref': 'refs/tags/v1.0', 'object': {'sha': 'a' * 40}}]
    if '/git/matching-refs/claims' in path or path.rstrip('/').endswith('/git/matching-refs/claims'):
        return [{'ref': 'refs/claims/12345', 'object': {'sha': 'b' * 40}}]
    if '/git/ref/versions/' in path and method == 'GET':
        name = path.rsplit('/', 1)[-1]
        if name in STATE['deleted']:
            raise urllib.error.HTTPError(path, 404, 'Not Found', {}, None)
        return {'ref': 'refs/versions/' + name, 'object': {'sha': 'f' * 40}}
    if '/git/refs/versions/' in path and method == 'DELETE':
        STATE['deleted'].append(path.rsplit('/', 1)[-1])
        return {}
    return {}
