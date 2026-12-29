// Round 13209 (w4), from main: the guards that fail on the base too are all named, not counted and sliced.
//
// Tonight a landing printed "7 guard(s) fail on the base too (0d3e6e78) and are not this landing's to fix" followed by six
// names, because the sentence sliced inherited[:6]. Nobody reading it could tell whether the seventh was real, and the
// seventh is exactly the one a lane would have to hand to somebody. The same slice was on the two refusals that name guards
// the landing broke or could not measure.
//
// This drives the two functions the landing uses, in the order it uses them: guards_failing_on_base measures seven failing
// guards, and inherited_sentence turns that list into the line a lane reads. It asserts the sentence names every one of them
// and that its count agrees with its list. Then the same helper with nine names, which is more than the old slice printed.
// GUARD-BUDGET: 90 s - seven guards measured against a tree of their own, two calls to the sentence it feeds, and one
// sample over thirty-three guards with the mention bound exercised.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { fixtureRepo } = require('./fixture-repo.cjs');

const N = 7;
const CHANGED = 'docs/probe.js';

// 1. seven guards that fail on the base too: measured by the real function, then named by the sentence it feeds.
//
// The measurement is driven on a tree of its own with a recording runner, because a landing's base has to be origin/main and
// a fixture cannot plant a guard there - so this exercises the two functions the landing calls, in order, rather than the
// landing's printing line. What it asserts is the state: which guards the measurement returns, and whether the sentence it
// produces names all of them.
{
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'r13209-'));
  try {
    fs.mkdirSync(path.join(tmp, 'tests'));
    const names = [];
    for (let i = 0; i < 7; i += 1) {
      const rel = 'tests/probe-red-' + i + '.test.cjs';
      fs.writeFileSync(path.join(tmp, rel), 'process.exit(1);\n');
      names.push(rel);
    }
    // a repository of its own, so guards_failing_on_base has a base commit to check out
    execFileSync('git', ['init', '-q'], { cwd: tmp });
    execFileSync('git', ['add', '-A'], { cwd: tmp });
    execFileSync('git', ['-c', 'user.name=probe', '-c', 'user.email=probe@example.invalid', 'commit', '-qm', 'probe'], { cwd: tmp });
    const probeBase = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: tmp, encoding: 'utf8' }).trim();
    const script = [
      'import sys, json, os',
      "sys.path.insert(0, 'scripts')",
      'import land',
      'fails = ' + JSON.stringify(names),
      'class R:',
      '    returncode = 1',
      'ran = []',
      'def runner(p):',
      '    ran.append(os.path.basename(p))',
      '    return R()',
      'got, _rest, _fixed = land.guards_failing_on_base(' + JSON.stringify(tmp) + ', ' + JSON.stringify(probeBase) + ', fails, runner=runner, budget=5.0)',
      'names_out = [g[0] if isinstance(g, (list, tuple)) else g for g in (got or [])]',
      'print(json.dumps({"got": names_out, "ran": ran, "said": land.inherited_sentence(sorted(names_out), ' + JSON.stringify(probeBase) + ')}))',
    ].join('\n');
    const out = JSON.parse(execFileSync('python3', ['-c', script], { cwd: path.resolve(__dirname, '..'), encoding: 'utf8',
      env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } }).trim().split('\n').pop());
    assert.equal((out.got || []).length, 7, 'the measurement returns all seven inherited guards: ' + JSON.stringify(out.got));
    assert.ok(out.said.startsWith('land: 7 guard(s) fail on the base too (' + probeBase.slice(0, 8) + ')'),
      'the sentence counts seven and names the tree: ' + out.said);
    const named = (out.said.match(/tests\/probe-red-\d+\.test\.cjs/g) || []);
    assert.equal(named.length, 7, 'and names every one of them, not a slice of them: ' + out.said);
    for (let i = 0; i < 7; i += 1) assert.ok(named.includes('tests/probe-red-' + i + '.test.cjs'),
      'including probe-red-' + i + ': ' + out.said);
  } finally { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { /* gone */ } }
}

// 2. the helper itself, with more names than the old slice allowed - the case that used to be cut
{
  const names = Array.from({ length: 9 }, (_, i) => 'tests/some-guard-' + i + '.test.cjs');
  const script = [
    'import sys, json',
    "sys.path.insert(0, 'scripts')",
    'import land',
    'print(json.dumps(land.inherited_sentence(' + JSON.stringify(names) + ', "' + 'a'.repeat(40) + '")))',
  ].join('\n');
  const said = JSON.parse(execFileSync('python3', ['-c', script], { cwd: path.resolve(__dirname, '..'), encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } }).trim());
  assert.match(said, /^land: 9 guard\(s\) fail on the base too \(aaaaaaaa\)/, 'the sentence counts all nine: ' + said);
  for (const n of names) assert.ok(said.includes(n), 'and names ' + n + ': ' + said);
}


// 3. the mention tier is bounded by time, not only by count: what does not fit is named with its own budget
{
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'r13209m-'));
  try {
    fs.mkdirSync(path.join(tmp, 'tests'));
    fs.writeFileSync(path.join(tmp, 'tests', 'shared.js'), '// the touched file\n');
    for (let i = 0; i < 3; i += 1) {
      fs.writeFileSync(path.join(tmp, 'tests', 'drive-' + i + '.test.cjs'),
        '// GUARD-BUDGET: 10 s\nconst { spawnSync } = require(\'node:child_process\');\nspawnSync(\'node\', [\'tests/shared.js\']);\n');
    }
    for (let i = 0; i < 30; i += 1) {
      // the mention has to be a real reference: a guard that only NAMES the file in a comment is not a mention any more,
      // and a fixture built from comments measures nothing
      fs.writeFileSync(path.join(tmp, 'tests', 'mention-' + i + '.test.cjs'),
        "// GUARD-BUDGET: 300 s\nrequire('./shared.js');\n");
    }
    const script = [
      'import sys, json, os, io',
      'os.environ["VP_GUARD_SAMPLE"] = "24"',
      "sys.path.insert(0, 'scripts')",
      'import land',
      'ran = []',
      'class R: returncode = 0',
      'def runner(p):',
      '    ran.append(os.path.basename(p))',
      '    return R()',
      'report = {}',
      'buf = io.StringIO()',
      'old = sys.stdout',
      'sys.stdout = buf',
      'code = 0',
      'try:',
      '    land.guards_naming(' + JSON.stringify(tmp) + ', ["tests/shared.js"], runner=runner, report=report, jobs=1)',
      'except SystemExit as e:',
      '    code = e.code',
      'finally:',
      '    sys.stdout = old',
      'print(json.dumps({"out": buf.getvalue(), "ran": ran, "code": code, "report": report}))',
    ].join('\n');
    const env = { ...process.env, VP_CALL_BUDGET: '400', PYTHONDONTWRITEBYTECODE: '1' };
    const out = JSON.parse(execFileSync('python3', ['-c', script], { cwd: path.resolve(__dirname, '..'), encoding: 'utf8', env }).trim().split('\n').pop());
    assert.equal(out.code, 0, 'the sample completes instead of refusing the landing: ' + String(out.out).slice(-500));
    const drivers = out.ran.filter((r) => /^drive-/.test(r));
    assert.equal(drivers.length, 3, 'every driver still runs: ' + JSON.stringify(out.ran));
    const mentions = out.ran.filter((r) => /^mention-/.test(r));
    assert.ok(mentions.length >= 1 && mentions.length < 30, 'and the mentions are bounded by the room: ' + mentions.length);
    assert.match(String(out.out), /mention guard\(s\) left out because the sample would not fit this call/,
      'what was left out is named: ' + String(out.out).slice(-500));
    assert.match(String(out.out), /mention-\d+\.test\.cjs \(300 s\)/, 'with the budget it would have cost: ' + String(out.out).slice(-500));
    const leftOut = (String(out.out).match(/mention-\d+\.test\.cjs/g) || []).length;
    // the cap chose 24 of the 30 mentions (16 by name, 8 by rotation); the other six were never in the sample and are counted
    // as left to the sweep. What this asserts is that every mention the cap CHOSE is either run or named as left out.
    // the cap is 24 in all and the three drivers take three of it, so the mention tier chose 21 of the 30; the other nine were
    // never in the sample and are counted as left to the sweep. What this asserts is that every mention the cap CHOSE is
    // either run or named as left out - the two halves of the sentence add up to the tier's own choice.
    const chosenByCap = 24 - drivers.length;
    assert.equal(leftOut + mentions.length, chosenByCap, 'every mention the cap chose is either run or named as left out: ran '
      + mentions.length + ', named ' + leftOut + ', cap chose ' + chosenByCap);
  } finally { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { /* gone */ } }
}


// 4. and the other half of the same sentence: when everything fits, nothing is left out and the line says so
{
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'r13209f-'));
  try {
    fs.mkdirSync(path.join(tmp, 'tests'));
    fs.writeFileSync(path.join(tmp, 'tests', 'shared.js'), '// the touched file\n');
    for (let i = 0; i < 3; i += 1) {
      fs.writeFileSync(path.join(tmp, 'tests', 'drive-' + i + '.test.cjs'),
        "// GUARD-BUDGET: 10 s\nrequire('./shared.js');\n");
    }
    for (let i = 0; i < 5; i += 1) {
      fs.writeFileSync(path.join(tmp, 'tests', 'mention-' + i + '.test.cjs'),
        "// GUARD-BUDGET: 5 s\nrequire('./shared.js');\n");
    }
    const script = [
      'import sys, json, os, io',
      'os.environ["VP_GUARD_SAMPLE"] = "24"',
      "sys.path.insert(0, 'scripts')",
      'import land',
      'ran = []',
      'class R: returncode = 0',
      'def runner(p):',
      '    ran.append(os.path.basename(p))',
      '    return R()',
      'buf = io.StringIO()',
      'old = sys.stdout',
      'sys.stdout = buf',
      'code = 0',
      'try:',
      '    land.guards_naming(' + JSON.stringify(tmp) + ', ["tests/shared.js"], runner=runner, report={}, jobs=1)',
      'except SystemExit as e:',
      '    code = e.code',
      'finally:',
      '    sys.stdout = old',
      'print(json.dumps({"out": buf.getvalue(), "ran": ran, "code": code}))',
    ].join('\n');
    const out = JSON.parse(execFileSync('python3', ['-c', script], { cwd: path.resolve(__dirname, '..'), encoding: 'utf8',
      env: { ...process.env, VP_CALL_BUDGET: '400', PYTHONDONTWRITEBYTECODE: '1' } }).trim().split('\n').pop());
    assert.equal(out.code, 0, 'the sample completes: ' + String(out.out).slice(-400));
    assert.equal(out.ran.length, 8, 'every guard that names the file runs when they all fit: ' + JSON.stringify(out.ran));
    assert.ok(!/left out because the sample would not fit/.test(String(out.out)),
      'and nothing is named as left out: ' + String(out.out).slice(-400));
    assert.match(String(out.out), /0 left to the nightly sweep/,
      'the line says plainly that nothing was left out: ' + String(out.out).slice(-400));
  } finally { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { /* gone */ } }
}

console.log('PASS every inherited red is named, the count agrees with the list, and the mention tier is bounded by time');
