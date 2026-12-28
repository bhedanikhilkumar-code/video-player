"""A stand-in GitHub API for round 13210's guards: the tag, the ref, the dispatch, and the version refs.

Round 13210 (w12). land.py calls this module instead of the network when VP_LAND_API_STUB names it, so a guard can drive
publish_release() and release_version_refs() and assert what the landing DID rather than what it printed. Everything the
guard wants to vary comes from the environment, so one stub serves every case:

  VP_REL_VERSION     the version package.json carries in the merge (default 44.5.0)
  VP_REL_TAG_EXISTS  '1' when the tag is already published
  VP_REL_VERSIONS    JSON list of {"name", "sha", "message"} for refs/versions/*
  VP_REL_LOG         where to write the call log
"""
import base64
import json
import os
import urllib.error

CALLS = []
STATE = {'version': os.environ.get('VP_REL_VERSION') or '44.5.0',
         'tag_exists': os.environ.get('VP_REL_TAG_EXISTS') == '1',
         'versions': json.loads(os.environ.get('VP_REL_VERSIONS') or '[]'),
         'created': None}


def _log():
    path = os.environ.get('VP_REL_LOG')
    if path:
        with open(path, 'w', encoding='utf-8') as fh:
            json.dump(CALLS, fh)


def _http(path, code):
    raise urllib.error.HTTPError(path, code, 'stub says %s' % code, {}, None)


def api(method, path, body=None, tok=None, quiet=False):
    CALLS.append({'method': method, 'path': path, 'body': body})
    _log()
    if '/contents/package.json' in path:
        return {'content': base64.b64encode(json.dumps({'version': STATE['version']}).encode()).decode()}
    if '/git/ref/heads/main' in path:
        return {'object': {'sha': 'd' * 40}, 'ref': 'refs/heads/main'}
    if '/git/matching-refs/claims' in path or path.rstrip('/').endswith('/git/matching-refs/claims'):
        return []
    if '/git/matching-refs/versions' in path:
        return [{'ref': 'refs/versions/' + v['name'], 'object': {'sha': v.get('sha') or 'f' * 40}}
                for v in STATE['versions']]
    if path.endswith('/git/commits') and method == 'POST':
        return {'sha': 'f' * 40}
    if '/commits/' in path and '/git/commits/' not in path:
        # the plain commits endpoint claim_number reads the tree from
        return {'sha': path.rsplit('/', 1)[-1], 'commit': {'tree': {'sha': 'e' * 40}, 'message': 'stub'}}
    if '/git/commits/' in path:
        sha = path.rsplit('/', 1)[-1]
        for v in STATE['versions']:
            if (v.get('sha') or 'f' * 40) == sha:
                return {'message': v.get('message') or ''}
        return {'message': ''}
    if '/git/ref/tags/' in path and method == 'GET':
        if STATE['created']:
            return {'ref': 'refs/tags/' + STATE['created'], 'object': {'sha': 'a' * 40}}
        if STATE['tag_exists']:
            return {'ref': 'refs/tags/' + path.rsplit('/', 1)[-1], 'object': {'sha': 'b' * 40}}
        _http(path, 404)
    if path.endswith('/git/tags') and method == 'POST':
        return {'sha': 'a' * 40, 'tag': (body or {}).get('tag')}
    if path.endswith('/git/refs') and method == 'POST':
        STATE['created'] = ((body or {}).get('ref') or '').split('refs/tags/')[-1]
        return {'ref': (body or {}).get('ref')}
    if '/git/refs/versions/' in path and method == 'DELETE':
        return {}
    if '/actions/workflows/' in path and path.endswith('/dispatches'):
        return {}
    return {}
