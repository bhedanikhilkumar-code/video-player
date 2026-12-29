// Round 13309 (worker 4): 13291 refuses a landing whose tree carries an already-published version, and a repair does not bump,
// so it carries the base's version - which its own landing published - and every repair was refused forever. Declaring
// package.json in --files is what claiming a version means. This guard drives the real functions in scripts/land.py:
// a landing that declares no version returns without a single API call and publishes nothing, and one that does claim a
// version still refuses before the commit when that tag is taken, and returns the tag when it is free.
//
// GUARD-BUDGET: 5 s - measured 0.3 s in this box's own pool on 2026-12-26, plus margin.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');

const root = path.resolve(__dirname, '..');
const scripts = path.join(root, 'scripts');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'round-version-'));
fs.writeFileSync(path.join(tmp, 'package.json'), JSON.stringify({ name: 'x', version: '48.4.0' }));

function run(files, tagState) {
  // tagState: 'taken' answers the tag read, 'free' raises 404, 'never' fails the run if any API call happens at all.
  const script = [
    'import sys, json, urllib.error',
    'sys.path.insert(0, ' + JSON.stringify(scripts) + ')',
    'import land',
    "land.REPO = 'owner/repo'",
    'calls = []',
    'def api(method, path, body=None, tok=None, quiet=False):',
    "    calls.append(method + ' ' + path)",
    "    if " + JSON.stringify(tagState) + " == 'never':",
    "        raise AssertionError('this landing should not have called the API: ' + calls[-1])",
    "    if " + JSON.stringify(tagState) + " == 'taken':",
    "        return {'object': {'sha': 'a' * 40}}",
    "    raise urllib.error.HTTPError(path, 404, 'Not Found', {}, None)",
    'land.api = api',
    'out = {}',
    'try:',
    "    out['returned'] = land.check_version_free('t', " + JSON.stringify(tmp) + ", " + JSON.stringify(files) + ')',
    'except SystemExit as e:',
    "    out['exit'] = e.code",
    "print(json.dumps({'out': out, 'calls': calls}))",
  ].join('\n');
  const res = spawnSync('python3', ['-c', script], { encoding: 'utf8' });
  const line = (res.stdout || '').trim().split('\n').pop();
  let parsed = null;
  try { parsed = JSON.parse(line); } catch (e) { parsed = null; }
  return { status: res.status, parsed, text: (res.stdout || '') + (res.stderr || '') };
}

// 1. A round that declares no version: no API call at all, and no tag.
const quiet = run(['scripts/land.py', 'tests/x.test.cjs'], 'never');
assert.equal(quiet.status, 0, 'a no-version round does not stop: ' + quiet.text);
assert.deepEqual(quiet.parsed.calls, [], 'a no-version round makes no API call at all: ' + JSON.stringify(quiet.parsed));
assert.equal(quiet.parsed.out.returned, null, 'and it publishes no tag: ' + JSON.stringify(quiet.parsed));

// 2. A round that claims a version whose tag is already published still refuses, with exit 7.
const taken = run(['scripts/land.py', 'package.json'], 'taken');
assert.equal(taken.status, 0, 'the python ran: ' + taken.text);
assert.equal(taken.parsed.out.exit, 7, 'a claimed version whose tag is taken still refuses: ' + JSON.stringify(taken.parsed));
assert.equal(taken.parsed.calls.length, 3, 'and it refuses after asking the tip what it carries and reading the tag: ' + JSON.stringify(taken.parsed.calls));

// 3. The accepting half: a claimed version whose tag is free returns the tag it would publish.
const free = run(['scripts/land.py', 'package.json'], 'free');
assert.equal(free.parsed.out.returned, 'v48.4', 'a claimed version whose tag is free returns the tag: ' + JSON.stringify(free.parsed));
assert.equal(free.parsed.calls.length, 3, 'after the tip read and one tag read: ' + JSON.stringify(free.parsed.calls));

// 4. The predicate the release is gated on, driven directly: the same list that skips the check skips the release.
const pred = spawnSync('python3', ['-c', [
  'import sys, json',
  'sys.path.insert(0, ' + JSON.stringify(scripts) + ')',
  'import land',
  "print(json.dumps([land.declares_version(['scripts/land.py']), land.declares_version(['package.json']), land.declares_version([])]))",
].join('\n')], { encoding: 'utf8' });
assert.equal(pred.status, 0, 'the predicate runs: ' + pred.stderr);
assert.deepEqual(JSON.parse(pred.stdout.trim()), [false, true, false],
  'declaring package.json is the only thing that makes a landing publish: ' + pred.stdout);

console.log('PASS a no-version round is untouched by the version check, a claimed one still refuses a taken tag, and a free tag is returned');
