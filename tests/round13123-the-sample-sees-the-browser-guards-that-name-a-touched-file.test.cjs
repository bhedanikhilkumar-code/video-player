// Round 13123 (w4): the sample sees the browser guards that name a touched file, and its "run alone" retry is alone.
//
// Two halves of one defect, both found on this desk today.
//
// The sample's candidate glob was tests/*.test.cjs, so the 6,137 *.browser.cjs guards could never be sampled at all.
// Measured on 489b0ddb: 114 of them name tests/fake-player-iframe.cjs and 71 name tests/page-source.cjs, and a change to
// either landed with "0 guard(s) name a file this landing touches" - the right answer to the wrong question.
//
// And the retry that decides "even run alone" ran inside the same thread pool as the run it was retrying, so on a shared
// one-CPU box it measured the sample's own load. Witnessed at 11:35: a landing of this lane's refused on three guards,
// and while it printed the refusal a landing it had not started was still running in the box - pid 14291, round8960's
// guard driving its own stack landing three minutes later. All three measured alone on a quiet box afterwards: 27 s, 12 s
// and 13 s, against a 60 s budget.
//
// The first half is checked on a temp tree with a recording runner; the second drives guards_naming's real pool with a
// fake run_guard, and asserts the ORDER of the stream - every retry starts after the last first attempt has ended.
// GUARD-BUDGET: 30 s - a temp tree, three calls into guards_naming with a fake runner, and one pooled run with sleeps.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
// Round 13467: the child that drives guards_naming needs call room of its own. land.py refuses to start a sample that cannot fit
// the call it is in - correctly - and this pool declares about a second of guard work plus its sleeps, so with no room stated
// the child aborts before it can measure anything and the guard fails on its own fixture. The room belongs to the fixture,
// not to the assertion.
const room = { ...process.env, VP_CALL_BUDGET: process.env.VP_CALL_BUDGET || '900' };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'r13123-'));
fs.mkdirSync(path.join(tmp, 'tests'));
fs.writeFileSync(path.join(tmp, 'tests', 'fake-shared.cjs'), '// the fixture every guard below requires\n');
for (let i = 0; i < 5; i += 1) fs.writeFileSync(path.join(tmp, 'tests', 'round10' + i + '-node.test.cjs'), "require('./fake-shared.cjs');\n");
for (let i = 0; i < 9; i += 1) fs.writeFileSync(path.join(tmp, 'tests', 'pin' + i + '-browser.browser.cjs'), "require('./fake-shared.cjs');\n");
fs.writeFileSync(path.join(tmp, 'tests', 'round999-unrelated.test.cjs'), "console.log('unrelated');\n");

const drive = (files) => {
  const script = [
    'import sys, json',
    "sys.path.insert(0, 'scripts')",
    'import land',
    'ran = []',
    'class R: returncode = 0',
    'def runner(p):',
    '    ran.append(p)',
    '    return R()',
    'report = {}',
    'land.guards_naming(' + JSON.stringify(tmp) + ', ' + JSON.stringify(files) + ', runner=runner, report=report, jobs=1)',
    "print(json.dumps({'report': report, 'ran': len(ran), 'said': land.sample_sentence(report)}))",
  ].join('\n');
  return JSON.parse(execFileSync('python3', ['-c', script], { cwd: root, encoding: 'utf8', env: room }).trim().split('\n').pop());
};

// The second half: the retry really is alone. This drives guards_naming's own pool - not the runner path, which is
// sequential already - with a run_guard that sleeps, so the ORDER of the stream is the thing being measured.
const tmp2 = fs.mkdtempSync(path.join(os.tmpdir(), 'r13123p-'));
fs.mkdirSync(path.join(tmp2, 'tests'));
fs.writeFileSync(path.join(tmp2, 'tests', 'fake-shared.cjs'), '// the fixture these three require\n');
for (const n of ['round01-slow.test.cjs', 'round100-node.test.cjs', 'round101-node.test.cjs']) fs.writeFileSync(path.join(tmp2, 'tests', n), "require('./fake-shared.cjs');\n");
const poolScript = [
  'import sys, json, time, threading',
  "sys.path.insert(0, 'scripts')",
  'import land',
  'events = []',
  'lock = threading.Lock()',
  'calls = {}',
  'def fake(path, root, budget, env=None):',
  '    rel = path.rsplit("/", 1)[-1]',
  '    with lock:',
  '        calls[rel] = calls.get(rel, 0) + 1',
  '        n = calls[rel]',
  '        events.append(["start", rel, n])',
  '    time.sleep(0.1 if "slow" in rel else 0.8)',
  '    with lock:',
  '        events.append(["end", rel, n])',
  '    if "slow" in rel:',
  '        return (None, 0.1)',
  '    return (0, 0.8)',
  'land.run_guard = fake',
  'ran, skipped, failed = land.guards_naming(' + JSON.stringify(tmp2) + ', ["tests/fake-shared.cjs"], jobs=3)',
  "print(json.dumps({'events': events, 'failed': failed}))",
].join('\n');
const pooled = JSON.parse(execFileSync('python3', ['-c', poolScript], { cwd: root, encoding: 'utf8', env: room }).trim().split('\n').pop());
const retryStart = pooled.events.findIndex((e) => e[0] === 'start' && e[2] === 2);
assert.ok(retryStart > 0, 'the guard that could not finish was retried: ' + JSON.stringify(pooled.events));
const firstEnds = pooled.events.map((e, i) => [e, i]).filter(([e]) => e[0] === 'end' && e[2] === 1).map(([, i]) => i);
assert.ok(firstEnds.length >= 2, 'the other guards ran and finished: ' + JSON.stringify(pooled.events));
assert.ok(firstEnds.every((i) => i < retryStart),
  'no retry starts before every first attempt has ended - that is what "run alone" means, and on the base the retry starts while the others are still running: '
  + JSON.stringify(pooled.events));
assert.ok(pooled.failed.some((f) => /round01-slow/.test(f)),
  'and the guard that still cannot finish is still called out as a budget failure, so the fix changed the order and not the verdict: '
  + JSON.stringify(pooled.failed));

const fixture = drive(['tests/fake-shared.cjs']);
assert.equal(fixture.report.browser_named, 9,
  'every browser guard that names the touched fixture is counted, got ' + JSON.stringify(fixture.report.browser_named));
assert.equal((fixture.report.browser_ran || []).length, fixture.report.browser_cap,
  'the browser sample runs exactly the cap: ' + JSON.stringify(fixture.report.browser_ran));
assert.equal(fixture.report.browser_cap, 3, 'and the cap is three, not everything: ' + fixture.report.browser_cap);
assert.equal(fixture.report.browser_left, 6, 'and the number left is stated, got ' + fixture.report.browser_left);
assert.equal(fixture.report.named, 5, 'the node guards that name it are still counted: ' + fixture.report.named);
assert.equal(fixture.ran, 5 + 3, 'five node guards and three browser guards really ran, got ' + fixture.ran);
assert.match(fixture.said || '', /9 browser guard\(s\) name it too: 3 ran .* 6 left/,
  'the landing says how many browser guards named it, how many ran and how many were left: ' + fixture.said);
assert.match(fixture.said || '', /smoke test, not coverage/, 'and says what the cap is worth: ' + fixture.said);

const unrelated = drive(['tests/round999-unrelated.test.cjs']);
assert.equal(unrelated.report.browser_named || 0, 0, 'an unrelated test still samples no browser guard: ' + JSON.stringify(unrelated.report));
// Round 16942 (w4): the file passed here IS the round's own test, and since 13097 a round's own new test is a candidate whatever its
// source says - at selection time it mentions the file it drives only in a comment. So exactly one node guard is named, and it is
// that file: the assertion is that nothing ELSE is picked up, which is what this half was always about.
assert.equal(unrelated.report.named || 0, 1,
  'the only node guard named is the round own test: ' + JSON.stringify(unrelated.report));
assert.equal(unrelated.ran, 1,
  'so one guard runs - the file itself - and no other: ' + JSON.stringify({ ran: unrelated.ran, report: unrelated.report }));

fs.rmSync(tmp, { recursive: true, force: true });
fs.rmSync(tmp2, { recursive: true, force: true });
console.log('round13123: a shared fixture samples the browser guards that name it, and a retry is measured after the pool has drained');
