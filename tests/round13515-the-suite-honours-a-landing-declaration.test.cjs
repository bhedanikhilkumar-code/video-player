// Round 13515 (w2), from main: a guard that needs a landing context says so in itself, and the suite honours it.
//
// The declaration lives in the guard's leading comment block and is read the way land.py reads GUARD-BUDGET (round
// 13465): a marker inside a string literal is not a declaration, so a guard that writes ABOUT this marker does not
// declare itself. A declared guard is a SKIP carrying its own reason in the main suite - never a pass, never a red - and
// the landing job runs it with VP_LANDING_CONTEXT=1. This drives the runner itself in a throwaway tree, so it is red on a
// runner that ignores the marker, and green only when the skip, its reason and its separate count are all real.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = process.cwd();
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'landing-decl-'));
fs.mkdirSync(path.join(tmp, 'tests'));
fs.mkdirSync(path.join(tmp, 'scripts'));
fs.copyFileSync(path.join(root, 'scripts', 'ci-regressions.py'), path.join(tmp, 'scripts', 'ci-regressions.py'));

const PASS = 'require("node:assert/strict"); console.log("ok");\n';
const PLAIN = 'a-plain.test.cjs';
const DECLARED = 'a-landing.test.cjs';
const QUOTED = 'a-quoted.test.cjs';
fs.writeFileSync(path.join(tmp, 'tests', PLAIN), PASS);
fs.writeFileSync(path.join(tmp, 'tests', DECLARED),
  '// GUARD-NEEDS-LANDING: it reads the round ledger, which only a landing writes\n' + PASS);
fs.writeFileSync(path.join(tmp, 'tests', QUOTED),
  'const why = "GUARD-NEEDS-LANDING: it is only talked about in a string";\n' + PASS);

function run(args, env) {
  const clean = Object.assign({}, process.env);
  delete clean.VP_LANDING_CONTEXT;
  const out = { code: 0, text: '' };
  try {
    out.text = execFileSync('python3', ['scripts/ci-regressions.py'].concat(args), {
      cwd: tmp, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: Object.assign(clean, env) });
  } catch (e) {
    out.code = e.status;
    out.text = String(e.stdout || '') + String(e.stderr || '');
  }
  return out;
}
function statuses() {
  const rows = JSON.parse(fs.readFileSync(path.join(tmp, 'test-results', 'node-0', 'results.json'), 'utf8'));
  const by = {};
  for (const r of rows) by[path.basename(r.file)] = r.status || (r.exit_code === 0 ? 'pass' : 'fail');
  return by;
}
function fresh() { fs.rmSync(path.join(tmp, 'test-results'), { recursive: true, force: true }); }

// 1. The main suite: the declared guard is a skip with its reason, and the count keeps it out of the passes.
fresh();
let r = run(['node', '--shard', '0', '--shards', '1'], {});
assert.equal(r.code, 0, 'a declared guard does not fail the main suite: ' + r.text.slice(-500));
assert.match(r.text, new RegExp('SKIP tests/' + DECLARED + ': needs a landing context: it reads the round ledger'),
  'the skip names the guard and the reason it declared');
let st = statuses();
assert.equal(st[DECLARED], 'skip', 'a declared guard is recorded as a skip, never as a pass');
assert.equal(st[PLAIN], 'pass', 'a guard that declares nothing still runs');
assert.equal(st[QUOTED], 'pass', 'a marker inside a string literal is not a declaration');
assert.match(r.text, /2\/2 scripts passed; 0 failed; 1 skipped/,
  'the shard line counts the skip separately from the passes, so a skip can never be read as a pass');

// 2. The landing job: the same guard runs, because the context it declared is there.
fresh();
r = run(['node', '--shard', '0', '--shards', '1'], { VP_LANDING_CONTEXT: '1' });
assert.equal(r.code, 0, 'the declared guard passes where the landing context exists: ' + r.text.slice(-500));
st = statuses();
assert.equal(st[DECLARED], 'pass', 'with VP_LANDING_CONTEXT the declared guard runs and passes');
assert.match(r.text, /3\/3 scripts passed; 0 failed; 0 skipped/, 'nothing is skipped when the context is there');

// 3. The landing job carries the declared guards and only them.
r = run(['node', '--landing', '--list'], { VP_LANDING_CONTEXT: '1' });
assert.equal(r.code, 0, 'the landing selection lists its guards: ' + r.text.slice(-500));
assert.match(r.text, /a-landing\.test\.cjs/, 'the landing selection carries the declared guard');
assert.ok(!r.text.includes(PLAIN), 'the landing job does not carry a guard that declares nothing');

// 4. The repository: the split is declared where it happened, and one declaration removed is one fewer. This one is
// green at landing by construction and can only go red on main - it is a ratchet against a marker being dropped, not
// evidence that the markers work.
const tests = fs.readdirSync(path.join(root, 'tests')).filter((n) => n.endsWith('.test.cjs'));
const declared = tests.filter((n) => /^\/\/ GUARD-NEEDS-LANDING: \S/.test(fs.readFileSync(path.join(root, 'tests', n), 'utf8')));
// Round 13569: nine, not ten. round11315 was in 13515's plan and should not have been - it fails on a missing
// devDependency in its own fixture, which a landing job would not supply either - so it is out of the set, and the
// markers 13515 meant to write are written here.
assert.ok(declared.length >= 9,
  'at least nine guards declare the landing context they need, and one removed is one fewer: ' + declared.length);

fs.rmSync(tmp, { recursive: true, force: true });
console.log('ok: the suite honours a landing declaration');
