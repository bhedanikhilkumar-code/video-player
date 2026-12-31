// GUARD-BUDGET: 30 s
// Round 16812 (w4): every GraphQL request land.py sends is written down, with the variables that decide it.
//
// w21's KIT62: the identical commit that land.py's createCommitOnBranch was refused for came back 200 by hand, so the difference
// is in the request land.py builds - expectedHeadOid and the deletion list are the only places it can be. A request that is not
// written down cannot be diffed, and the refusal destroys it, so each one goes to /tmp/land-gql-<round>-<n>.json as it is sent.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..');
const driver = `
import io, json, os, sys
sys.path.insert(0, ${JSON.stringify(path.join(ROOT, 'scripts'))})
import land

land.refuse_a_real_call_with_a_stub = lambda where: None
land._LANDING_NUMBER = 'PROBE42'
land._GQL_SEQ = 0

class Answer:
    def read(self):
        return b'{}'
    def __enter__(self):
        return self
    def __exit__(self, *a):
        return False

sent = []
def transport(req, timeout=None):
    sent.append(req)
    return Answer()
land.urllib.request.urlopen = transport

VARS = {'input': {'branch': {'branchName': 'w4/probe'}, 'expectedHeadOid': 'b' * 40,
                  'fileChanges': {'additions': [{'path': 'index.html', 'contents': 'x'}],
                                  'deletions': [{'path': 'app-1.old.js'}]}}}
land.graphql('mutation { createCommitOnBranch(input: $input) { commit { oid } } }', VARS, 'stub')
where = '/tmp/land-gql-PROBE42-1.json'
body = json.load(open(where, encoding='utf-8')) if os.path.exists(where) else {}
print('RESULT ' + json.dumps({'sent': len(sent), 'where': where, 'exists': os.path.exists(where),
                              'oid': ((body.get('variables') or {}).get('input') or {}).get('expectedHeadOid'),
                              'dels': (((body.get('variables') or {}).get('input') or {}).get('fileChanges') or {}).get('deletions')}))
`;
const out = execFileSync('python3', ['-c', driver], { encoding: 'utf8' });
const m = out.match(/RESULT (\{.*\})/);
assert.ok(m, 'the probe should report what was written down: ' + out.slice(-400));
const v = JSON.parse(m[1]);
assert.equal(v.sent, 1, 'the request must still be sent: ' + v.sent);
assert.ok(v.exists, 'and it must be written down at ' + v.where);
assert.equal(v.oid, 'b'.repeat(40),
  'the file must carry the variable that decides the request - the expected head is where w21 expects the difference: ' + v.oid);
assert.deepEqual(v.dels, [{ path: 'app-1.old.js' }],
  'and the deletions, the other place a difference can be: ' + JSON.stringify(v.dels));
fs.rmSync(v.where, { force: true });
console.log('ok - a GraphQL request is written down with the variables that decide it');
