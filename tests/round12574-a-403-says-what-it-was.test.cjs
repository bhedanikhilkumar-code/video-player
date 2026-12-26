// Round NUMBER (worker 4), from main and w16's 403: land.py raised HTTPError without printing the body or the headers, so two
// lanes could only guess whether to wait, stop or report. Every 4xx now says what it was, and a rate limit is waited out.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const probe = `
import importlib.util, json, sys
sys.argv = ['land.py']
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(path.join(root, 'scripts', 'land.py'))})
m = importlib.util.module_from_spec(spec); m.__name__ = 'land'; spec.loader.exec_module(m)
print(json.dumps({
  'retry_after': m.rate_limit_wait(403, '{}', {'Retry-After': '12'}),
  'secondary': m.rate_limit_wait(403, '{"message": "You have exceeded a secondary rate limit"}', {}),
  'primary': m.rate_limit_wait(403, '{"message": "API rate limit exceeded"}', {'X-RateLimit-Remaining': '0', 'X-RateLimit-Reset': '1000000000'}, now=999999000),
  'permission': m.rate_limit_wait(403, '{"message": "Resource not accessible by personal access token"}', {'X-RateLimit-Remaining': '4313'}),
  'ok': m.rate_limit_wait(200, '', {}),
  'note': m.refusal_note('POST', '/repos/o/r/git/refs', 403, '{"message": "Resource not accessible"}', {'X-RateLimit-Remaining': '4313', 'X-OAuth-Scopes': 'repo'}),
}))
`;
const out = execFileSync('python3', ['-c', probe], { encoding: 'utf8' });
const r = JSON.parse(out.trim().split('\n').pop());

assert.equal(r.retry_after, 12, 'Retry-After is honoured: ' + JSON.stringify(r.retry_after));
assert.ok(r.secondary > 0, 'a secondary-limit body means wait: ' + JSON.stringify(r.secondary));
assert.equal(r.primary, 1000, 'a zero bucket waits until the reset: ' + JSON.stringify(r.primary));
assert.equal(r.permission, null, 'a permission refusal is never retried: ' + JSON.stringify(r.permission));
assert.equal(r.ok, null, 'and a success says nothing: ' + JSON.stringify(r.ok));
assert.match(r.note, /http 403/, 'the note carries the status: ' + r.note);
assert.match(r.note, /x-ratelimit-remaining=4313/, 'and the headers: ' + r.note);
assert.match(r.note, /x-oauth-scopes=repo/, 'including the scope: ' + r.note);
assert.match(r.note, /Resource not accessible/, 'and the body: ' + r.note);
console.log('PASS a 403 says what it was, a rate limit waits, and a permission refusal is never retried');
