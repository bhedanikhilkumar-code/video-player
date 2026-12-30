// Round 13601 (w4): two browser guards never drive a page at once, and node guards still share the pool.
//
// Measured (w6, same box): one browser guard 11.4 s alone, 26.9 s at two (2.4x), 82.2 s at three (7.2x) - superlinear, and
// the same in separate worktrees. The sample ran everything in one pool of six, so three browser guards were killed at their
// own declarations for time the pool had spent.
//
// This drives the real entry path: guards_naming() over a fixture tree whose guards record when they start and end. The
// assertions are on the recorded intervals on disk, not on anything the harness prints.
// The case that must ACCEPT is the node guards: they keep the pool, so two of them do overlap.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const land = path.join(root, 'scripts', 'land.py');
const tmp = '/tmp/vp-browserpool-' + process.pid;
fs.rmSync(tmp, { recursive: true, force: true });
fs.mkdirSync(path.join(tmp, 'tests'), { recursive: true });
const log = path.join(tmp, 'intervals.log');

// Each fixture guard mentions index.html (so it is a candidate) and records start/end either side of a sleep.
const fixture = (name) => [
  "const fs = require('node:fs');",
  'const log = ' + JSON.stringify(log) + ';',
  "const name = " + JSON.stringify(name) + ';',
  'const t = () => Date.now();',
  "fs.appendFileSync(log, 'start ' + name + ' ' + t() + '\\n');",
  'setTimeout(() => {',
  "  fs.appendFileSync(log, 'end ' + name + ' ' + t() + '\\n');",
  '}, 1200);',
  // Round w13r: this named index.html in a comment, and round 14408 made a comment stop counting as a mention - correctly.
  // The fixture names the file the way a real guard does, in its code, so the sampler still picks it up.
  "const touched = 'index.html';",
].join('\n');
for (const n of ['a', 'b', 'c']) fs.writeFileSync(path.join(tmp, 'tests', 'probe-' + n + '.browser.cjs'), fixture(n));
for (const n of ['d', 'e']) fs.writeFileSync(path.join(tmp, 'tests', 'probe-' + n + '.test.cjs'), fixture(n));

const probe = `
import importlib.util, json, os
os.environ['VP_CALL_BUDGET'] = '900'
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(land)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
ran, skipped, failed = m.guards_naming(${JSON.stringify(tmp)}, ['index.html'], budget=180, jobs=4, env=dict(os.environ))
print('PROBE' + json.dumps({'ran': ran, 'skipped': skipped, 'failed': failed}))
`;
const run = spawnSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8' });
assert.equal(run.status, 0, 'the probe failed: ' + ((run.stderr || '') + (run.stdout || '')).slice(0, 1200));
const line = (run.stdout || '').split('\n').find((l) => l.startsWith('PROBE'));
assert.ok(line, 'the probe printed no result: ' + (run.stdout || '').slice(0, 600) + (run.stderr || '').slice(0, 600));
const out = JSON.parse(line.slice(5));
assert.equal(out.failed.length, 0, 'a fixture guard failed: ' + JSON.stringify(out.failed));

// Turn the log into intervals.
const rows = fs.readFileSync(log, 'utf8').trim().split('\n').map((l) => l.split(' '));
const starts = {}, spans = {};
for (const [kind, name, ts] of rows) {
  if (kind === 'start') starts[name] = Number(ts);
  else spans[name] = [starts[name], Number(ts)];
}
const names = Object.keys(spans);
assert.equal(names.length, 5, 'expected five guards to run, saw ' + JSON.stringify(names));

// 1. No two browser guards may overlap.
const browser = names.filter((n) => /^[abc]$/.test(n)).sort();
for (let i = 0; i < browser.length; i++) {
  for (let j = i + 1; j < browser.length; j++) {
    const [s1, e1] = spans[browser[i]], [s2, e2] = spans[browser[j]];
    assert.ok(e1 <= s2 || e2 <= s1,
      'browser guards ' + browser[i] + ' and ' + browser[j] + ' drove a page at the same time (' +
      s1 + '-' + e1 + ' vs ' + s2 + '-' + e2 + '); three at once take 82.2 s where one takes 11.4 s, so the pool kills ' +
      'an honest browser guard at its own declaration.');
  }
}

// 2. The accept case: node guards keep the pool, so at least two of them do overlap.
const nodes = names.filter((n) => /^[de]$/.test(n)).sort();
const overlap = spans[nodes[0]][0] < spans[nodes[1]][1] && spans[nodes[1]][0] < spans[nodes[0]][1];
assert.ok(overlap, 'the node guards did not overlap, so the browser slot has serialised the whole pool: ' +
  JSON.stringify(nodes.map((n) => [n, spans[n]])));

console.log('PASS browser guards run one at a time in the sample, and node guards still share the pool');
