// Round 13513 (w4): the claim that matters is not that the wrapper runs, it is that a run under it leaves nothing behind.
//
// The harness prints what the box looked like before and after every run, with the delta this run added. Measured before this
// round: a clean browser boot-and-close adds 6 to 8 zombies, every time, because chromium's tree orphans at close and lands on
// PID 1, which never reaps. This runs the same browser guard twice - once through the wrapper, once with it turned off - and
// reads the harness's own line from each. The wrapped run must add none, and the direct run must add some, so the number
// being 0 cannot be a run that never booted a browser.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const HARNESS = path.join(__dirname, 'round538-harness.cjs');
const root = path.resolve(__dirname, '..');
const tmp = '/tmp/vp-subreaper-z-' + process.pid;
fs.mkdirSync(tmp, { recursive: true });
const fixture = path.join(tmp, 'boots-a-browser.cjs');
fs.writeFileSync(fixture,
  "require(" + JSON.stringify(HARNESS) + ")(async ({ p }) => { await p.evaluate(() => document.title); });\n");

function run(env) {
  const r = spawnSync(process.execPath, [fixture], {
    cwd: root, encoding: 'utf8', timeout: 180000,
    env: Object.assign({}, process.env, { VP_TEST_ROOT: root }, env || {}),
  });
  const line = (r.stdout || '').split('\n').filter((l) => l.includes('after the run')).pop() || '';
  const m = /(\d+) added by this run/.exec(line);
  const booted = /box - /.test(r.stdout || '');
  return { status: r.status, line: line.trim(), added: m ? Number(m[1]) : null, booted, stderr: (r.stderr || '').slice(0, 400) };
}

const rows = [];
try {
  const wrapped = run({});
  assert.equal(wrapped.status, 0, 'the browser guard passed through the wrapper: ' + wrapped.status + ' ' + wrapped.stderr);
  assert.equal(wrapped.booted, true, 'the harness booted and printed the box it measured: ' + wrapped.line);
  assert.notEqual(wrapped.added, null, 'the run said what it added: ' + wrapped.line);
  assert.equal(wrapped.added, 0, 'a run under the wrapper adds no zombies: ' + wrapped.line);
  rows.push('under the wrapper: ' + wrapped.added + ' added by the run');

  const direct = run({ VP_SUBREAPER: '0' });
  assert.equal(direct.status, 0, 'the same guard passed with the wrapper off: ' + direct.status + ' ' + direct.stderr);
  assert.notEqual(direct.added, null, 'the direct run said what it added: ' + direct.line);
  assert.ok(direct.added > 0, 'and it adds some, so 0 above is the wrapper and not a run that never booted: ' + direct.line);
  rows.push('with VP_SUBREAPER=0: ' + direct.added + ' added by the run');
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}

console.log('PASS a run under the subreaper adds no zombies, and the same run without it does');
for (const row of rows) console.log('  ' + row);
