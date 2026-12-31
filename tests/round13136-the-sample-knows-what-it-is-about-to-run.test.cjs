// Round 13136 (w4): the sample tells the guards that DRIVE a touched file from the ones that only mention it, bounds each
// tier, and refuses to start a sample that cannot fit the call.
//
// w12's 13135 repairs tests/round10702, which about 96 guards name and 24 run - two of them boot the app and drive 10702 as
// children at 37 s and 20 s each. The sample for that shape was over 100 s while land.py's estimate said 35 s, and two
// attempts died at the call ceiling. The cause is one line: the candidate test is a plain substring, so a comment that
// mentions the file counts exactly as much as a spawn that drives it.
//
// v2, from main: the first shape of this round said every driver runs whatever the cap. Landing scripts/land.py itself made
// 148 of 172 candidates drivers at 5785 s of declared budgets - the tier is right for the case it was written for and needs a
// bound for the case of landing the tool itself. So the drivers take the cap first, the mentions fill what is left of it, and
// a sample whose worst case does not fit the call refuses before it runs a single guard.
//
// This drives guards_naming on trees of its own, with the cap set low, and asserts which files actually ran.
// GUARD-BUDGET: 40 s - three temp trees and four calls into guards_naming with a recording runner.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const SHARED = 'shared-fixture.cjs';

function tree(files) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'r13136-'));
  fs.mkdirSync(path.join(tmp, 'tests'));
  fs.writeFileSync(path.join(tmp, 'tests', SHARED), '// the fixture\n');
  for (const [name, body] of Object.entries(files)) fs.writeFileSync(path.join(tmp, 'tests', name), body);
  return tmp;
}

function call(tmp, cap, budget) {
  const script = [
    'import sys, json, os',
    'os.environ["VP_GUARD_SAMPLE"] = "' + cap + '"',
    "sys.path.insert(0, 'scripts')",
    'import land',
    'ran = []',
    'class R: returncode = 0',
    'def runner(p):',
    '    ran.append(os.path.basename(p))',
    '    return R()',
    'report = {}',
    'try:',
    '    land.guards_naming(' + JSON.stringify(tmp) + ', ["tests/' + SHARED + '"], runner=runner, report=report, jobs=1)',
    "    print(json.dumps({'ok': True, 'ran': ran, 'report': report}))",
    'except SystemExit as e:',
    "    print(json.dumps({'ok': False, 'code': e.code, 'ran': ran}))",
  ].join('\n');
  // a real landing runs this with VP_CALL_BUDGET in the hundreds; the refusal case is the one that sets it low
  const env = { ...process.env, VP_CALL_BUDGET: String(budget === undefined ? 600 : budget) };
  const out = execFileSync('python3', ['-c', script], { cwd: root, encoding: 'utf8', env });
  return JSON.parse(out.trim().split('\n').pop());
}

// 1. Twelve guards whose own NAMES mention the fixture, so on the base they fill the cap and the one that drives it is
//    dropped. That is deterministic: the base runs the twelve and never the driver.
const named = {};
for (let i = 0; i < 12; i += 1) named['round10' + i + '-' + SHARED.replace('.cjs', '') + '.test.cjs'] = '// this one mentions ' + SHARED + ' and runs nothing\n';
named['round01-the-one-that-runs-it.test.cjs'] = "const { spawnSync } = require('node:child_process');\nspawnSync('node', ['tests/" + SHARED + "']);\n";
const a = call(tree(named), 2);
assert.equal(a.ok, true, 'the sample ran: ' + JSON.stringify(a));
assert.ok(a.ran.includes('round01-the-one-that-runs-it.test.cjs'),
  'the guard that DRIVES the touched file runs even though twelve others name it and the cap is two: ran ' + JSON.stringify(a.ran));
assert.equal(a.ran.length, 2, 'and the cap still bounds the whole sample: ran ' + JSON.stringify(a.ran));
assert.equal(a.ran.filter((r) => /shared-fixture/.test(r)).length, 1,
  'one mention fills the room the driver left, and the other eleven are left: ran ' + JSON.stringify(a.ran));
assert.equal(a.report.drive.length, 1, 'the report names the one that drives it: ' + JSON.stringify(a.report.drive));
assert.equal(a.report.mentioned, 12, 'and counts the twelve that only mention it: ' + a.report.mentioned);

// 2. The bound: five drivers and a cap of two runs two drivers and no mentions, not five.
const many = {};
for (let i = 0; i < 5; i += 1) many['round2' + i + '-drives-it.test.cjs'] = "const { spawnSync } = require('node:child_process');\nspawnSync('node', ['tests/" + SHARED + "']);\n";
for (let i = 0; i < 12; i += 1) many['round3' + i + '-mentions-it.test.cjs'] = '// only mentions ' + SHARED + '\n';
const b = call(tree(many), 2);
assert.equal(b.ok, true, 'the bounded sample ran: ' + JSON.stringify(b));
assert.equal(b.ran.length, 2, 'five drivers under a cap of two runs two, not five: ran ' + JSON.stringify(b.ran));
assert.equal(b.ran.filter((r) => /drives-it/.test(r)).length, 2,
  'and both of the two are drivers, so no mention took a slot: ran ' + JSON.stringify(b.ran));

// 3. The refusal: a sample whose worst case cannot fit the call stops before it runs a guard.
const tight = call(tree(many), 2, 5);
assert.equal(tight.ok, false, 'a sample that cannot fit the call refuses rather than printing the number and running: ' + JSON.stringify(tight));
assert.equal(tight.code, 4, 'and it refuses with the landing\'s own code: ' + JSON.stringify(tight));
assert.equal(tight.ran.length, 0, 'before a single guard has run: ' + JSON.stringify(tight.ran));

// 4. The line it says BEFORE running anything carries both tiers and the worst case in seconds.
const said = execFileSync('python3', ['-c', [
  'import sys, json, os, io, contextlib',
  'os.environ["VP_GUARD_SAMPLE"] = "2"',
  "sys.path.insert(0, 'scripts')",
  'import land',
  'buf = io.StringIO()',
  'class R: returncode = 0',
  'with contextlib.redirect_stdout(buf):',
  '    land.guards_naming(' + JSON.stringify(tree(many)) + ', ["tests/' + SHARED + '"], runner=lambda p: R(), jobs=1)',
  'print(json.dumps({"said": buf.getvalue()}))',
].join('\n')], { cwd: root, encoding: 'utf8', env: { ...process.env, VP_CALL_BUDGET: '600' } });
const line = JSON.parse(said.trim().split('\n').pop()).said;
assert.match(line, /about to run 2 guard\(s\)/, 'the line says how many are about to run: ' + line);
assert.match(line, /2 of the 5 that drive it/, 'and how many of the drivers are in it: ' + line);
assert.match(line, /0 of the 12 that only mention it/, 'and that no mention took a slot: ' + line);
assert.match(line, /up to \d+ s/, 'and the worst case in seconds: ' + line);

console.log('PASS the guards that drive a touched file run first out of the cap, the mentions fill what is left, and a sample that cannot fit the call refuses');
