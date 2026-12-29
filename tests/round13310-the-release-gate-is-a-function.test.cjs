// Round 13310 (worker 4): the release is decided by a function, not by a line inside main().
//
// 13309 put the release behind declares_version(files) at the call site inside main(), where the name is args.files - so
// every landing merged, dropped its branch, and then died with NameError before it could print its release line. The check
// was right and its caller was wrong. This guard drives the function main() calls, so the caller cannot be the untested part:
// a round that declares package.json publishes, a round that does not prints its skip line and touches nothing.
//
// GUARD-BUDGET: 20 s
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const scripts = path.join(root, 'scripts');

function run(files) {
  const script = [
    'import sys, json',
    'sys.path.insert(0, ' + JSON.stringify(scripts) + ')',
    'import land',
    'calls = []',
    'def publish_release(tok, merge_sha):',
    "    calls.append(['publish', tok, merge_sha])",
    "    return 'v48.5'",
    'land.publish_release = publish_release',
    'def api(method, path, body=None, tok=None, quiet=False):',
    "    calls.append(['api', method, path])",
    "    raise AssertionError('a landing that declares no version must not touch the API: ' + path)",
    'land.api = api',
    "out = land.maybe_publish_release('t', 'a' * 40, " + JSON.stringify(files) + ')',
    "print(json.dumps({'out': out, 'calls': calls}))",
  ].join('\n');
  const res = spawnSync('python3', ['-c', script], { encoding: 'utf8' });
  const line = (res.stdout || '').trim().split('\n').pop();
  let parsed = null;
  try { parsed = JSON.parse(line); } catch (e) { parsed = null; }
  return { status: res.status, parsed, text: (res.stdout || '') + (res.stderr || '') };
}

const quiet = run(['scripts/land.py', 'tests/x.test.cjs']);
assert.equal(quiet.status, 0, 'the release gate runs for a no-version round: ' + quiet.text);
assert.deepEqual(quiet.parsed.calls, [], 'a no-version round publishes nothing and calls nothing: ' + JSON.stringify(quiet.parsed));
assert.equal(quiet.parsed.out, null, 'and it reports no tag: ' + JSON.stringify(quiet.parsed));

const publishing = run(['scripts/land.py', 'package.json']);
assert.equal(publishing.status, 0, 'the release gate runs for a version round: ' + publishing.text);
assert.deepEqual(publishing.parsed.calls, [['publish', 't', 'a'.repeat(40)]],
  'a version round publishes exactly once, on the merge: ' + JSON.stringify(publishing.parsed));
assert.equal(publishing.parsed.out, 'v48.5', 'and it returns the tag it published: ' + JSON.stringify(publishing.parsed));

const sig = spawnSync('python3', ['-c', [
  'import sys, inspect, json',
  'sys.path.insert(0, ' + JSON.stringify(scripts) + ')',
  'import land',
  "print(json.dumps(list(inspect.signature(land.maybe_publish_release).parameters)))",
].join('\n')], { encoding: 'utf8' });
assert.equal(sig.status, 0, 'the function can be introspected: ' + sig.stderr);
assert.deepEqual(JSON.parse(sig.stdout.trim()), ['tok', 'merge_sha', 'files'],
  'the release gate takes the file list as an argument, so its caller cannot leave it undefined: ' + sig.stdout);

console.log('PASS the release is decided by a function that takes the file list: no version publishes nothing, a version publishes once');
