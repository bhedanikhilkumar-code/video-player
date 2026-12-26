// Round 11947 (w2): the sweep's three classes, proved on a fixture small enough to read.
//
// The sweep exists because a red guard sat on main for two hours while landings ran without the guard suite. Its report is
// only worth reading if the three classes are told apart: a test that asserted and lost is red, a test that could not run
// is not, and a stray bundle file is named instead of turning every bundle-counting check red at once.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const SWEEP = path.join(__dirname, '..', 'scripts', 'source-shape-sweep.cjs');

function fixture(files, bundles) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sweep-'));
  fs.mkdirSync(path.join(dir, 'tests'));
  const named = bundles.named || 'app-1.aaaaaaaaaa.js';
  fs.writeFileSync(path.join(dir, 'index.html'), '<script src="' + named + '"></script>\n');
  for (const f of [named].concat(bundles.stray || [])) fs.writeFileSync(path.join(dir, f), '/*b*/\n');
  for (const [name, body] of Object.entries(files)) fs.writeFileSync(path.join(dir, 'tests', name), body);
  return dir;
}

function sweep(dir, names) {
  // a nested `node --test` inherits the outer runner's context and then reports nothing at all - the sweep is meant to
  // run on its own, so it is handed a clean one
  const env = { ...process.env, SWEEP_ROOT: dir, SWEEP_LIMIT_MS: '3000', SWEEP_TESTS: names.map((n) => path.join(dir, 'tests', n)).join(',') };
  delete env.NODE_TEST_CONTEXT;
  const r = spawnSync(process.execPath, [SWEEP], { cwd: dir, encoding: 'utf8', timeout: 110000, env });
  return { status: r.status, out: (r.stdout || '') + (r.stderr || '') };
}

test('a clean tree is green and exits 0', () => {
  const dir = fixture({ 'ok.test.cjs': 'const test=require("node:test");test("holds",()=>{});\n' }, {});
  const r = sweep(dir, ['ok.test.cjs']);
  assert.equal(r.status, 0, r.out);
  assert.match(r.out, /stray: 0/);
  assert.match(r.out, /red:   0/);
});

test('an assertion is red, a throw is not, and a stray bundle is named', () => {
  const dir = fixture({
    'ok.test.cjs': 'const test=require("node:test");test("holds",()=>{});\n',
    'red.test.cjs': 'const test=require("node:test");const a=require("node:assert");test("claims",()=>{a.equal(1,2);});\n',
    'threw.test.cjs': 'const test=require("node:test");test("broken",()=>{throw new Error("fixture missing");});\n',
  }, { stray: ['app-1.bbbbbbbbbb.js'] });
  const r = sweep(dir, ['ok.test.cjs', 'red.test.cjs', 'threw.test.cjs']);
  assert.equal(r.status, 1, 'a red test makes the sweep exit 1: ' + r.out);
  assert.match(r.out, /stray: 1 - app-1\.bbbbbbbbbb\.js/, 'the stray bundle is named: ' + r.out);
  assert.match(r.out, /red:   1[\s\S]*claims/, 'the asserting test is the red one: ' + r.out);
  assert.match(r.out, /threw: 1[\s\S]*broken/, 'the throwing test is reported apart from red: ' + r.out);
  assert.match(r.out, /check-bundles and ci-static are skipped/, 'the poisoned checks are skipped, not reported red: ' + r.out);
});

test('a file that never finishes is named as one, not left to stall the sweep', () => {
  const dir = fixture({
    'hang.test.cjs': 'const test=require("node:test");test("stalls",()=>{const t=Date.now();while(Date.now()-t<300000){}});\n',
  }, {});
  const started = Date.now();
  const r = sweep(dir, ['hang.test.cjs']);
  assert.equal(r.status, 0, 'a file that cannot run is not evidence about main: ' + r.out);
  assert.match(r.out, /did not finish: .*hang\.test\.cjs/, 'the sweep names the file: ' + r.out);
  assert.ok(Date.now() - started < 60000, 'and it does not take the nightly down with it');
});
