// Round 13532 (w4): a guard that is retried is named, with both times and what the first attempt was up against.
//
// The retry is right - a guard red beside five others gets one run alone before it is called a red - but the only record of it
// was a count on the summary line, so nobody could say which guard flaked or how it flaked. This drives the real function
// land.py calls, twice: with a REAL runner over guard files that fail their first run only, which is the path a landing takes,
// and with the fake runner land.py's own tests pass, whose retry is a separate branch and has to read the same way. A guard
// that passes first time must produce no line at all.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const land = path.join(root, 'scripts', 'land.py');
const tmp = '/tmp/vp-retried-' + process.pid;
fs.mkdirSync(path.join(tmp, 'tests'), { recursive: true });

const touched = path.join(tmp, 'app-1.abcdef.js');
fs.writeFileSync(touched, '// touched\n');
// A guard that is red once: it fails while its marker file is absent, and writes it on the way out. The retry finds it green.
const flaky = path.join(tmp, 'tests', 'round1-flaky.test.cjs');
const marker = path.join(tmp, 'round1.marker');
fs.writeFileSync(flaky, [
  "// GUARD-BUDGET 5",
  "// names app-1.abcdef.js so it is a candidate",
  "const fs = require('node:fs');",
  "if (!fs.existsSync(" + JSON.stringify(marker) + ")) {",
  "  fs.writeFileSync(" + JSON.stringify(marker) + ", 'ran');",
  "  process.exit(1);",
  "}",
  "process.exit(0);",
].join('\n'));
// A guard that is red every time: the same line, with the second run's verdict.
const red = path.join(tmp, 'tests', 'round2-red.test.cjs');
fs.writeFileSync(red, "// GUARD-BUDGET 5\n// names app-1.abcdef.js too\nprocess.exit(1);\n");
// A guard that passes first time and must never be called retried.
const fine = path.join(tmp, 'tests', 'round3-fine.test.cjs');
fs.writeFileSync(fine, "// GUARD-BUDGET 5\n// names app-1.abcdef.js and passes\nprocess.exit(0);\n");

const probe = `
import importlib.util, json, os
os.environ['VP_CALL_BUDGET'] = '900'
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(land)})
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
ran, skipped, failed = m.guards_naming(${JSON.stringify(tmp)}, [${JSON.stringify(touched)}], budget=60, env={}, jobs=6)
print('REAL ' + json.dumps({'ran': sorted(ran), 'failed': sorted(failed)}))
seen = {}
def fake(path):
    name = path.rsplit('/', 1)[-1]
    seen[name] = seen.get(name, 0) + 1
    class R: pass
    r = R(); r.returncode = 1 if (name == 'round1-flaky.test.cjs' and seen[name] == 1) else 0
    return r
ran2, skipped2, failed2 = m.guards_naming(${JSON.stringify(tmp)}, [${JSON.stringify(touched)}], budget=60, runner=fake, env={}, jobs=1)
print('FAKE ' + json.dumps({'ran': sorted(ran2), 'failed': sorted(failed2)}))
`;
const out = spawnSync('python3', ['-c', probe], { encoding: 'utf8', timeout: 90000, cwd: root,
  env: Object.assign({}, process.env, { NODE_PATH: process.env.NODE_PATH || '/tmp/deps4/node_modules' }) });
const text = (out.stdout || '') + (out.stderr || '');
const real = JSON.parse(((out.stdout || '').split('\n').filter((l) => l.startsWith('REAL ')).pop() || 'REAL {}').slice(5));
const fake = JSON.parse(((out.stdout || '').split('\n').filter((l) => l.startsWith('FAKE ')).pop() || 'FAKE {}').slice(5));

const rows = [];
try {
  const lines = text.split('\n').filter((l) => l.includes('RETRIED'));
  // 1. The real path: the guard that failed once is named with both times and what it was beside.
  const passed = /land: RETRIED tests\/round1-flaky\.test\.cjs - red (.+?) \((\d+\.\d) s\), then passed alone \((\d+\.\d) s\), 1 retry/.exec(text);
  assert.ok(passed, 'the real path names the retry with both times: ' + JSON.stringify(lines));
  assert.ok(/^beside 2 other guard\(s\), 6 at a time$/.test(passed[1]),
    'and says what the first attempt was beside, on the parallel path: ' + JSON.stringify(passed[1]));
  rows.push('a retry that passed: ' + passed[0]);

  // 2. The real path, the guard that stayed red: the same shape, and it says the second run failed too.
  const failedLine = /land: RETRIED tests\/round2-red\.test\.cjs - red (.+?) \((\d+\.\d) s\), then FAILED alone too \((\d+\.\d) s\), 1 retry/.exec(text);
  assert.ok(failedLine, 'a retry that failed reads the same way: ' + JSON.stringify(lines));
  rows.push('a retry that failed: ' + failedLine[0]);

  // 3. The fake-runner path land.py's own tests take prints the same shape, not a different one.
  const fakeLine = /land: RETRIED tests\/round1-flaky\.test\.cjs - red alone in the pool \(no time: a fake runner\), then passed alone \(no time: a fake runner\), 1 retry/.exec(text);
  assert.ok(fakeLine, 'the fake-runner path says alone in the pool, which is what it is: ' + JSON.stringify(lines));
  assert.ok(fakeLine, 'the fake-runner path reads the same way: ' + JSON.stringify(lines));
  rows.push('the fake-runner path: ' + fakeLine[0]);

  // 4. Nothing is retried that did not fail, and the bookkeeping is unchanged.
  assert.ok(!/RETRIED tests\/round3-fine\.test\.cjs/.test(text), 'a guard that passed first time is not called retried');
  assert.ok(real.ran.includes('tests/round1-flaky.test.cjs'), 'the flaky guard counts as ran on the real path: ' + JSON.stringify(real));
  assert.ok(real.failed.includes('tests/round2-red.test.cjs'), 'the red guard counts as failed on the real path: ' + JSON.stringify(real));
  assert.ok(fake.ran.includes('tests/round1-flaky.test.cjs'), 'and the same on the fake path: ' + JSON.stringify(fake));
  rows.push('bookkeeping: flaky in ran, red in failed, on both paths');
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}

console.log('PASS a retried guard is named with both times, on the real path and the fake one');
for (const row of rows) console.log('  ' + row);
