// GUARD-BUDGET: 30 s
// Round 16776 (w4): a refused GraphQL mutation prints GitHub's own words, not an echo of the request.
//
// w21's KIT62 aborted three times on createCommitOnBranch and each time the log carried a traceback and a truncated echo of the
// mutation land.py had sent - no status, no body, no reason - so nobody could tell a duplicate path from a flaky transport. The
// refusal's body is the answer: GraphQL puts the reason in errors[].message.
//
// The guard drives land.graphql itself, with the transport replaced by one that answers the way GitHub does, both ways: a body
// carrying errors[].message must be printed as the reason, and an empty body (a 499 often has one) must be reported as a dropped
// request rather than as a silence. In neither case may the mutation's own input be what reaches the log.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..');
const driver = `
import io, json, sys, urllib.error
sys.path.insert(0, ${JSON.stringify(path.join(ROOT, 'scripts'))})
import land

land.refuse_a_real_call_with_a_stub = lambda where: None

class Answer:
    def __init__(self, body):
        self.body = body
    def read(self):
        return self.body.encode()
    def __enter__(self):
        return self
    def __exit__(self, *a):
        return False

class Transport:
    def __init__(self, code, body):
        self.code, self.body = code, body
    def __call__(self, req, timeout=None):
        raise urllib.error.HTTPError(req.full_url, self.code, 'refused', {}, io.BytesIO(self.body.encode()))

QUERY = 'mutation($input: CreateCommitOnBranchInput!) { createCommitOnBranch(input: $input) { commit { oid } } }'
VARS = {'input': {'branch': {'branchName': 'w4/probe'},
                  'fileChanges': {'additions': [{'path': 'index.html', 'contents': 'PROBE-PAYLOAD-MARKER'}]}}}

def ask(code, body):
    land.urllib.request.urlopen = Transport(code, body)
    err = io.StringIO()
    old = sys.stderr
    sys.stderr = err
    raised = None
    try:
        land.graphql(QUERY, VARS, 'stub')
    except Exception as e:
        raised = type(e).__name__
    finally:
        sys.stderr = old
    return {'said': err.getvalue().strip(), 'raised': raised}

out = {
  'named': ask(502, json.dumps({'errors': [{'message': 'A path was requested for deletion which does not exist as of commit abc123'}]})),
  'empty': ask(499, ''),
}
print('RESULT ' + json.dumps(out))
`;
const out = execFileSync('python3', ['-c', driver], { encoding: 'utf8' });
const m = out.match(/RESULT (\{.*\})/);
assert.ok(m, 'the probe should report what was said: ' + out.slice(-400));
const v = JSON.parse(m[1]);
assert.match(v.named.said, /A path was requested for deletion which does not exist/,
  'the refusal must be printed in GitHub\'s own words - errors[].message is the reason a lane can act on: ' + v.named.said);
assert.match(v.named.said, /http 502/, 'and it must name the status it came with: ' + v.named.said);
assert.equal(v.named.raised, 'HTTPError', 'the refusal is still raised, so the caller decides what to do: ' + v.named.raised);
assert.match(v.empty.said, /empty body/,
  'an empty body - what a 499 usually carries - must be reported as the transport dropping the request, not as silence: '
  + v.empty.said);
for (const one of [v.named.said, v.empty.said]) {
  assert.ok(!/PROBE-PAYLOAD-MARKER|fileChanges/.test(one),
    'and the mutation\'s own input must never be what reaches the log - it is the one thing that names no cause: ' + one);
}
console.log('ok - a refused GraphQL call prints GitHub\'s reason, never an echo of the request');
