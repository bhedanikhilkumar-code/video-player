// Round w13t (w13), from main and 14471: the log said "failed (0.0 s, exit 1)" and the guard's own message - the reason -
// was nowhere, so the lane went looking in the wrong place. And w4's first attempt died on HTTP 499 from /graphql: a
// transient server-side answer that is worth one more try when repeating cannot double an effect, and never worth one after
// a merge or a push.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'landfixes-'));
const run = path.join(dir, 'run.py');
fs.writeFileSync(run, `
import importlib.util, json
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
out = {}
out['failed'] = m.guard_verdict('tests/round1-x.test.cjs', 1, 0.0, 5, 'AssertionError: the row is missing\\n    at line 12\\n')
out['failed_empty'] = m.guard_verdict('tests/round1-x.test.cjs', 1, 0.4, 5, '')
out['safe'] = {
  'get': m.retry_is_safe('GET', '/repos/o/r/git/ref/heads/main', None),
  'merges': m.retry_is_safe('POST', '/repos/o/r/merges', {'base': 'main'}),
  'push': m.retry_is_safe('POST', '/repos/o/r/git/refs', {'ref': 'refs/heads/x'}),
  'graphql_read': m.retry_is_safe('POST', '/graphql', {'query': '{ repository { name } }'}),
  'graphql_mutation': m.retry_is_safe('POST', '/graphql', {'query': 'mutation { addStar(input:{}) { clientMutationId } }'}),
}
print(json.dumps(out))
`);
const out = JSON.parse(execFileSync('python3', [run], { cwd: root, encoding: 'utf8',
  env: Object.assign({}, process.env, { VP_LAND_REEXEC: '1' }) }).trim().split('\n').pop());

const [verdict, sentence] = out.failed;
assert.equal(verdict, 'failed', 'a guard that failed is still a failure: ' + JSON.stringify(out.failed));
assert.match(sentence, /Its last 2 line\(s\)/, 'and the sentence carries what it printed: ' + sentence);
assert.match(sentence, /AssertionError: the row is missing/, 'the message itself: ' + sentence);
assert.match(sentence, /at line 12/, 'and the line after it: ' + sentence);
assert.equal(out.failed_empty[0], 'failed', 'a guard that failed silently is still a failure');
assert.doesNotMatch(out.failed_empty[1], /Its last 0 line/, 'and no empty tail is invented: ' + out.failed_empty[1]);

assert.equal(out.safe.get, true, 'a GET may always be repeated');
assert.equal(out.safe.merges, false, 'a merge may never be repeated: a 499 there may already have merged');
assert.equal(out.safe.push, false, 'and neither may a ref push');
assert.equal(out.safe.graphql_read, true, 'a GraphQL read may be repeated');
assert.equal(out.safe.graphql_mutation, false, 'a GraphQL mutation may not');

console.log('PASS a failed guard says what it printed, and only a repeatable request is retried');
