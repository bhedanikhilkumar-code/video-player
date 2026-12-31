// Round 13158 (w4), from main: the sample splits its cap, so the sha1 rotation cannot be starved by the name match.
//
// A guard whose own name mentions the touched file is never sampled away (8556), which is right, and nothing bounded that
// half (13136 bounded the drivers and the mentions separately). So on a landing that touches scripts/land.py, where 40 of
// 192 candidates name the file, the rotation was handed nothing: 13131's own log says "72 ran: 72 whose own name mentions
// the file, 0 from a sample ordered by the sha1". The same guards ran on every land.py round all night while 152 ran on
// none, and the record called it swept.
//
// This drives guards_naming on trees of its own with the cap set low, and asserts WHICH FILES RAN - the state, not the
// sentence. Four cases: more name-matching guards than slots, the case that ACCEPTS with three of them, a rotation too thin
// to fill its share, and a set that fits.
// GUARD-BUDGET: 40 s - five temp trees and five calls into guards_naming with a recording runner.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const SHARED = 'shared-fixture.cjs';

function tree(files) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'r13158-'));
  fs.mkdirSync(path.join(tmp, 'tests'));
  fs.writeFileSync(path.join(tmp, 'tests', SHARED), '// the fixture\n');
  for (const [name, body] of Object.entries(files)) fs.writeFileSync(path.join(tmp, 'tests', name), body);
  return tmp;
}

function call(tmp, cap) {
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
  // The fixture's guards declare no budget, so each costs the 30 s default: 24 of them is 720 s, and the sample refuses to
  // start in a call that cannot fit it (13136). This rehearses the selection, not a real landing's wall.
  // PYTHONDONTWRITEBYTECODE: the import below would leave scripts/__pycache__ in the tree a landing is about to hash.
  const env = { ...process.env, VP_CALL_BUDGET: '5000', PYTHONDONTWRITEBYTECODE: '1' };
  const out = execFileSync('python3', ['-c', script], { cwd: root, encoding: 'utf8', env });
  return JSON.parse(out.trim().split('\n').pop());
}

const MENTION = '// this one mentions ' + SHARED + ' and runs nothing\n';
const nameMatched = (n) => {
  const out = {};
  for (let i = 0; i < n; i += 1) out['round10' + String(i).padStart(2, '0') + '-shared-fixture.test.cjs'] = MENTION;
  return out;
};
const onlyMentioning = (n) => {
  const out = {};
  for (let i = 0; i < n; i += 1) out['round20' + String(i).padStart(2, '0') + '-unrelated-name.test.cjs'] = MENTION;
  return out;
};

// 1. More name-matching guards than slots: on the base the twenty-four name-matched fill the cap and the rotation gets none.
{
  const a = call(tree({ ...nameMatched(40), ...onlyMentioning(20) }), 24);
  assert.equal(a.ok, true, 'the sample ran: ' + JSON.stringify(a).slice(0, 300));
  assert.equal(a.ran.length, 24, 'the cap still bounds the whole sample: ' + a.ran.length);
  const byName = a.ran.filter((r) => /shared-fixture/.test(r)).length;
  const byRotation = a.ran.length - byName;
  assert.equal(byName, 16, 'two thirds of the cap went to the guards whose own name mentions the file: ' + JSON.stringify(a.ran));
  assert.equal(byRotation, 8, 'and the rotation still got its share, which is the assertion that would have caught this: '
    + JSON.stringify(a.ran));
  assert.equal(a.report.matched, 16, 'the report counts what the name half ran: ' + a.report.matched);
  assert.equal(a.report.sampled, 8, 'and what the rotation ran: ' + a.report.sampled);
}

// 2. The case that ACCEPTS: three name-matching guards, so the name half uses three slots and hands sixteen back.
{
  const a = call(tree({ ...nameMatched(3), ...onlyMentioning(30) }), 24);
  assert.equal(a.ok, true, 'the sample ran: ' + JSON.stringify(a).slice(0, 300));
  assert.equal(a.ran.length, 24, 'the cap is still the cap: ' + a.ran.length);
  assert.equal(a.ran.filter((r) => /shared-fixture/.test(r)).length, 3, 'all three name-matching guards ran: ' + JSON.stringify(a.ran));
  assert.equal(a.report.sampled, 21, 'and the slots they did not use went to the rotation: ' + a.report.sampled);
}

// 3. A rotation too thin to fill its share hands the spare back to the name half, so the cap is not wasted.
{
  const a = call(tree({ ...nameMatched(40), ...onlyMentioning(2) }), 24);
  assert.equal(a.ok, true, 'the sample ran: ' + JSON.stringify(a).slice(0, 300));
  assert.equal(a.ran.length, 24, 'the cap is filled even when one half has nothing left: ' + a.ran.length);
  assert.equal(a.report.sampled, 2, 'the rotation ran the only two it had: ' + a.report.sampled);
  assert.equal(a.report.matched, 22, 'and the six it could not use went back to the name half: ' + a.report.matched);
}

// 4. A set that fits runs whole, and the split does not shrink it.
{
  const a = call(tree({ ...nameMatched(3), ...onlyMentioning(4) }), 24);
  assert.equal(a.ok, true, 'the sample ran: ' + JSON.stringify(a).slice(0, 300));
  assert.equal(a.ran.length, 7, 'every guard that names the file ran when they all fit: ' + JSON.stringify(a.ran));
  assert.equal(a.report.sampled, 0, 'and nothing was sampled away: ' + a.report.sampled);
  assert.equal(a.report.left, 0, 'with nothing left to the sweep: ' + a.report.left);
}

console.log('PASS the sample splits its cap between the name match and the sha1 rotation, and neither half starves the other');
