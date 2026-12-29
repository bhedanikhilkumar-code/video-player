// GUARD-BUDGET: 60 s
// Round 16313 (w13), from main: 9a7e5df1c Verified, its round commit d8b9b46b7 unsigned; 16 of the last 40 commits on main are unverified.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

assert.ok(src.includes('def rebuild_head_on_branch(tok, branch, message, path, text)'), 'the rebuild has one signed path');
assert.ok(src.includes("createCommitOnBranch(input: $input)"), 'and it is createCommitOnBranch');
const ledger = src.slice(src.indexOf('def refresh_ledger_blob('), src.indexOf('def refresh_ledger_blob(') + 2500);
const version = src.slice(src.indexOf('def rebuild_head_with_version('), src.indexOf('def rebuild_head_with_version(') + 2500);
assert.ok(!ledger.includes("api('POST', '/repos/%s/git/commits'"), 'the ledger rebuild does not create an unsigned commit');
assert.ok(!version.includes("api('POST', '/repos/%s/git/commits'"), 'the version rebuild does not create an unsigned commit');
assert.ok(ledger.includes('rebuild_head_on_branch(') && version.includes('rebuild_head_on_branch('), 'both rebuilds go through it');

const probe = `
import base64, json, sys
sys.path.insert(0, 'scripts')
import land

land.api = lambda method, path, body=None, tok=None, quiet=False: {'object': {'sha': 'headsha'}}
seen = {}
def fake_graphql(query, variables, tok):
    seen['query'] = query
    seen['variables'] = variables
    return {'data': {'createCommitOnBranch': {'commit': {'oid': 'newsha'}}}}
land.graphql = fake_graphql
land.commit_refused = lambda res: False

made = land.rebuild_head_on_branch('tok', 'w13/round-x', 'Round 1: a thing\\n\\nbody line', 'package.json', '{"version":"1.0.0"}')
assert made == 'newsha', made
assert 'createCommitOnBranch' in seen['query'], seen['query']
inp = seen['variables']['input']
assert inp['expectedHeadOid'] == 'headsha', inp['expectedHeadOid']
add = inp['fileChanges']['additions'][0]
assert add['path'] == 'package.json', add['path']
assert base64.b64decode(add['contents']).decode('utf8') == '{"version":"1.0.0"}', add['contents']
assert inp['message']['headline'] == 'Round 1: a thing', inp['message']['headline']
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 50000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - a rebuilt commit is created through createCommitOnBranch');
