// Round 8986: the 405 handler raised ValueError instead of telling the lane to resume.
//
// From w10: api PUT /pulls/N/merge returned 405, and the handler that caught it raised "too many values to unpack
// (expected 3)" because the re-applied path called push_and_merge - which returns four values - as `sha, pr, title`.
// The commit was pushed, two pull requests were left open, and the round number was taken while it was stuck.
//
// Two things are pinned here. The unpack, because it is the exact crash: every call site of push_and_merge must take
// four names. And the sentence a refused merge produces, driven with the state written in the test - a 405 with
// mergeable_state clean means main moved, so the answer is --resume, and a conflicted pull request is the only one
// that gets closed.
const assert = require('assert');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(ROOT, 'scripts', 'land.py');

const call = (code, state) => {
  const js = JSON.stringify(state);
  const out = execFileSync('python3', ['-c', [
    'import importlib.util, json',
    'spec = importlib.util.spec_from_file_location("land", ' + JSON.stringify(LAND) + ')',
    'm = importlib.util.module_from_spec(spec)',
    'spec.loader.exec_module(m)',
    'state = json.loads(' + JSON.stringify(js) + ')',
    'print(json.dumps({"sentence": m.refusal_after_merge(' + code + ', 4155, "lane4/x", "c58560a4a4a5", state),',
    '  "closes": m.closes_a_pull_request(state)}))',
  ].join('\n')], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } });
  return JSON.parse(out.trim());
};

// 1. the unpack: every push_and_merge call site takes four names, because the function returns four
const source = fs.readFileSync(LAND, 'utf8');
const calls = source.split('\n').filter((l) => /=\s*push_and_merge\(/.test(l));
assert.ok(calls.length >= 2, 'both call sites should be found, found ' + calls.length);
for (const line of calls) {
  const lhs = line.split('=')[0];
  const names = lhs.split(',').map((s) => s.trim()).filter(Boolean);
  assert.strictEqual(names.length, 4,
    'push_and_merge returns four values, so the call must take four names - this is the crash w10 hit: ' + line.trim());
}

// 2. a 405 with a clean pull request says resume, and does not close it
const clean405 = call(405, { mergeable: true, mergeable_state: 'clean' });
assert.strictEqual(clean405.closes, false, 'a clean pull request must not be closed on a 405');
assert.ok(/main moved under the landing/.test(clean405.sentence), 'a 405 should say main moved: ' + clean405.sentence);
assert.ok(/--resume 4155/.test(clean405.sentence), 'a 405 should give the resume command: ' + clean405.sentence);
assert.ok(/http 405/.test(clean405.sentence), 'the sentence should carry the code');

// 3. a conflicted pull request is the one that gets closed, and the sentence does not pretend it can be resumed
const dirty = call(405, { mergeable: false, mergeable_state: 'dirty' });
assert.strictEqual(dirty.closes, true, 'a conflicted pull request is closed');
assert.ok(!/--resume/.test(dirty.sentence), 'a conflicted pull request is not offered a resume: ' + dirty.sentence);

// 4. a 422 on a clean pull request is still a resume, because the state decides and not the code
const clean422 = call(422, { mergeable: true, mergeable_state: 'clean' });
assert.ok(/--resume 4155/.test(clean422.sentence), 'a mergeable pull request is resumed whatever the refusal code');

console.log('round 8986: every push_and_merge call takes four names, a 405 on a clean pull request ends with a resume '
  + 'command rather than a traceback, and only a conflicted pull request is closed');
