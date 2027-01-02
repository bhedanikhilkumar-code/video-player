// Round 17586: the deployed smoke itself must catch a language pack that never arrives.
// It builds the deploy's own split dist, serves it, runs scripts/smoke-deployed.cjs against it,
// and requires the pack-blocked check to be there and to pass. Red on the base: that check does not exist.
const assert = require('node:assert');
const { spawn, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const LINE = 'PASS a blocked language pack leaves an English page';

function freePort() {
  const net = require('node:net');
  return new Promise((resolve) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => { const port = srv.address().port; srv.close(() => resolve(port)); });
  });
}

(async () => {
  const build = spawnSync('node', ['scripts/package-static.mjs'], { cwd: ROOT, encoding: 'utf8', timeout: 180000, env: Object.assign({}, process.env) });
  assert.equal(build.status, 0, 'the static build runs: ' + String(build.stderr || build.stdout).split('\n').slice(-3).join(' '));

  const distRoot = path.join(ROOT, 'dist');
  const dir = fs.existsSync(path.join(distRoot, 'index.html')) ? distRoot : path.join(distRoot, 'video-player');
  assert.ok(fs.existsSync(path.join(dir, 'index.html')), 'the build wrote a document to serve: ' + dir);
  const packs = fs.readdirSync(dir).filter((f) => /^lang-[a-z]{2}\./.test(f));
  assert.ok(packs.length >= 1, 'the build split the app into language packs, so a blocked pack is a case at all: ' + packs.join(', '));

  // A plain python http.server: the smoke is known to load the build from it, and a hand-rolled server was the thing that broke here.
  const port = await freePort();
  const server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1', '--directory', dir], { cwd: ROOT, stdio: 'ignore' });
  const base = 'http://127.0.0.1:' + port + '/';
  let out;
  try {
    await new Promise((r) => setTimeout(r, 1500));
    const run = spawnSync('node', ['scripts/smoke-deployed.cjs', base], { cwd: ROOT, encoding: 'utf8', timeout: 240000, env: Object.assign({}, process.env, { NODE_PATH: path.join(ROOT, 'node_modules') }) });
    out = String(run.stdout || '') + String(run.stderr || '');
  } finally {
    try { server.kill('SIGKILL'); } catch (e) {}
  }
  if (!/SMOKE (OK|FAILED)/.test(out)) console.log('smoke output was:\n' + out.split('\n').slice(0, 12).join('\n'));
  console.log('smoke tail: ' + out.trim().split('\n').slice(-3).join(' | ').slice(0, 400));
  const line = out.split('\n').filter((l) => l.indexOf('a blocked language pack') >= 0);
  console.log('smoke: ' + (line.length ? line.join(' | ').slice(0, 300) : '(no pack-blocked line at all)'));
  assert.equal(line.filter((l) => l.startsWith('PASS')).length, 1, 'the deployed smoke checks a blocked language pack: ' + (line.join(' | ') || 'the smoke has no such case'));
  const ok = line.find((l) => l.startsWith('PASS'));
  assert.ok(/lang en/.test(ok), 'the smoke asserts the page stays English: ' + ok);
  assert.ok(/line with a retry/.test(ok), 'the smoke asserts the line and its retry are there: ' + ok);
  assert.ok(/0 Hindi and 0 mixed/.test(ok), 'the smoke asserts no Hindi and no mixed element is left: ' + ok);
  assert.ok(!/^FAIL /m.test(out), 'the whole smoke passes on a local build of this tree: ' + out.split('\n').filter((l) => l.startsWith('FAIL')).join(' | '));
  console.log('PASS round 17586');
})().catch((e) => {
  console.log('FAIL round 17586: ' + String((e && e.message) || e));
  process.exitCode = 1;
});
