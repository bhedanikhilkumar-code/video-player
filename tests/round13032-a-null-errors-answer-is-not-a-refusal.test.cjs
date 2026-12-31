// Round 13032 (w2, desk): a commit answer that carries "errors": null is a commit, not a refusal.
//
// land.py's commit step decided with `if 'errors' in res` - presence, not truthiness - so a 200 whose errors key was an
// explicit null aborted a landing whose commit had already been created, and the only detail it printed was json.dumps(None),
// the word "null". w12 met it on 13020: a 20 MB mutation, the commit made, "ABORT: the commit for the round did not happen,
// so nothing was merged". The same line also cut a real server message at 400 characters.
//
// This guard holds the predicate itself, in both directions, and the detail the refusal prints. It runs land.py's own
// functions rather than a whole landing: the defect is one condition, and a fixture landing would be proving the fixture.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const LAND = process.env.LAND_PY || path.join(ROOT, 'scripts', 'land.py');

const probe = (expr) => {
  const script = [
    'import importlib.util, json, sys',
    'spec = importlib.util.spec_from_file_location("land_under_test", ' + JSON.stringify(LAND) + ')',
    'mod = importlib.util.module_from_spec(spec)',
    'spec.loader.exec_module(mod)',
    'print(json.dumps(' + expr + '))',
  ].join('\n');
  const out = spawnSync('python3', ['-c', script], { encoding: 'utf8' });
  if (out.status !== 0) return { error: (out.stderr || '').trim().split('\n').slice(-3).join(' | ') };
  return { value: JSON.parse(out.stdout) };
};

const call = (name, arg) => probe('mod.' + name + '(' + arg + ')');

// 1. the predicate exists at all
const missing = call('commit_refused', '{}');
assert.ok(!missing.error, 'land.py has no commit_refused(res) to decide a commit answer: ' + missing.error);

// 2. a null errors key is a success - this is the defect, and on the base it is a refusal
const nullKey = call('commit_refused', '{"data": {"createCommitOnBranch": {"commit": {"oid": "abc"}}}, "errors": None}');
assert.deepEqual(nullKey, { value: false }, 'a 200 with "errors": null was read as a refused commit: ' + JSON.stringify(nullKey));

// 3. no errors key at all is a success
const noKey = call('commit_refused', '{"data": {"createCommitOnBranch": {"commit": {"oid": "abc"}}}}');
assert.deepEqual(noKey, { value: false }, 'a plain success was read as a refused commit: ' + JSON.stringify(noKey));

// 4. a real errors array is a refusal, and an empty one is not
const realErrors = call('commit_refused', '{"data": {"createCommitOnBranch": None}, "errors": [{"type": "NOT_FOUND", "message": "boom-13032"}]}');
assert.deepEqual(realErrors, { value: true }, 'a real errors array was not read as a refusal: ' + JSON.stringify(realErrors));
const emptyErrors = call('commit_refused', '{"data": {"createCommitOnBranch": {"commit": {"oid": "abc"}}}, "errors": []}');
assert.deepEqual(emptyErrors, { value: false }, 'an empty errors array was read as a refusal: ' + JSON.stringify(emptyErrors));

// 5. the detail a refusal prints carries the server message whole past the old 400-character cut
const longMessage = 'boom-13032: ' + 'padding '.repeat(60) + 'the-end-of-the-message';
const detail = probe('mod.commit_refusal_detail({"errors": [{"message": ' + JSON.stringify(longMessage) + '}]})');
assert.ok(!detail.error, 'land.py has no commit_refusal_detail(res): ' + detail.error);
assert.ok(detail.value.includes('boom-13032'), 'the detail does not carry the message: ' + String(detail.value).slice(0, 200));
assert.ok(detail.value.includes('the-end-of-the-message'), 'the detail cut the message at 400 characters: ' + String(detail.value).slice(-200));
assert.ok(detail.value.length <= 2000, 'the detail is not capped at 2000 characters: ' + detail.value.length);

// 6. the commit step decides with the predicate, not with a presence test of its own
const src = fs.readFileSync(LAND, 'utf8');
assert.ok(/if commit_refused\(res\):/.test(src), 'the commit step does not decide with commit_refused(res)');
assert.ok(!/if 'errors' in res:/.test(src), 'the commit step still decides with a presence test');

console.log('PASS a null errors answer is not a refusal, and a real one prints its message whole');
