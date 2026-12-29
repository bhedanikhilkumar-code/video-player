// Round 13292 (w12): round 13210 checked the shape of a version and nothing else, so a tree that kept its base's version
// landed - w19's 13248 merged carrying 46.8.0, the same version as its first parent, and the landing then tried to publish a
// tag w3 had already cut. A merge whose version equals its base's can never be released, so the step is checked before the
// commit: exactly one step above the base, or a refusal that names the tree, the base and the version the rule says.
// --fix-version writes the right version instead, loudly, and this guard pins both halves.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.join(__dirname, '..');

function repo(baseVersion, treeVersion) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'verstep-'));
  const git = (...a) => execFileSync('git', a, { cwd: dir, encoding: 'utf8' }).trim();
  git('init', '-q');
  git('config', 'user.email', 'guard@example.invalid');
  git('config', 'user.name', 'guard');
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'x', version: baseVersion }, null, 2) + '\n');
  git('add', 'package.json');
  git('commit', '-qm', 'the base');
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'x', version: treeVersion }, null, 2) + '\n');
  return { dir, base: git('rev-parse', 'HEAD') };
}

function drive(dir, base, fix, declares) {
  const script = `
import importlib.util, json
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
m._DECLARES_VERSION = ${declares === false ? "False" : "True"}
# Round 13317 (w12): the step rule now applies only to a landing that carries a player file, so a tree declaring a
# version has to say what it changed. The step is what this guard is about, so the changed set carries index.html.
m._FILES = ["index.html", "package.json"]
code, out = 0, None
try:
    out = m.check_version_step(${JSON.stringify(dir)}, ${JSON.stringify(base)}, fix=${fix ? 'True' : 'False'})
except SystemExit as e:
    code = e.code
print(json.dumps({"code": code, "version": out}))
`;
  const file = path.join(os.tmpdir(), 'verstep-' + process.pid + '-' + Math.random().toString(16).slice(2) + '.py');
  fs.writeFileSync(file, script);
  const out = execFileSync('python3', [file], { cwd: root, encoding: 'utf8' });
  return JSON.parse(out.trim().split('\n').pop());
}

// one step above the base passes, and the version comes back
for (const [base, tree] of [['46.7.0', '46.8.0'], ['46.9.0', '47.0.0'], ['9.9.0', '10.0.0']]) {
  const r = repo(base, tree);
  const out = drive(r.dir, r.base, false);
  assert.equal(out.code, 0, base + ' -> ' + tree + ' passes (' + JSON.stringify(out) + ')');
  assert.equal(out.version, tree, 'and the tree version is what it read (' + JSON.stringify(out) + ')');
}

// Round 14580 (lane w13): the three ways a round gets it wrong - the base's own version, a skipped step, a wrong major - are
// no longer refusals. The number a merge may publish is derived from the base inside the lock, so the landing writes it and
// names the number the tree carried; both rounds that shipped without a tag tonight (14496, 14558) were this exact case.
for (const [base, tree, want] of [['46.8.0', '46.8.0', '46.9.0'], ['46.7.0', '46.9.0', '46.8.0'], ['46.7.0', '47.0.0', '46.8.0']]) {
  const r = repo(base, tree);
  const out = drive(r.dir, r.base, false);
  assert.equal(out.code, 0, base + ' -> ' + tree + ' lands instead of refusing (' + JSON.stringify(out) + ')');
  assert.equal(out.version, want, base + ' -> ' + tree + ' takes the step above the base (' + JSON.stringify(out) + ')');
  const written = JSON.parse(fs.readFileSync(path.join(r.dir, 'package.json'), 'utf8')).version;
  assert.equal(written, want, 'and the file on disk carries it (' + written + ')');
}

// --fix-version writes the version the rule derives, and the tree then passes without the flag
{
  const r = repo('46.8.0', '46.8.0');
  const fixed = drive(r.dir, r.base, true);
  assert.equal(fixed.code, 0, '--fix-version does not refuse (' + JSON.stringify(fixed) + ')');
  assert.equal(fixed.version, '46.9.0', 'and it writes the step above the base (' + JSON.stringify(fixed) + ')');
  const written = JSON.parse(fs.readFileSync(path.join(r.dir, 'package.json'), 'utf8')).version;
  assert.equal(written, '46.9.0', 'the file on disk carries it (' + written + ')');
  const after = drive(r.dir, r.base, false);
  assert.equal(after.code, 0, 'and the tree passes without the flag now (' + JSON.stringify(after) + ')');
}

// a landing that does not declare package.json is not setting a version: it warns instead of refusing, because that is what
// every probe landing in the fixture repositories is, and a warning is the honest thing for a real round that forgot
{
  const r = repo('46.8.0', '46.8.0');
  const out = drive(r.dir, r.base, false, false);
  assert.equal(out.code, 0, 'a landing that declares no package.json is warned, not refused (' + JSON.stringify(out) + ')');
  assert.equal(out.version, '46.8.0', 'and it keeps the version the tree carries (' + JSON.stringify(out) + ')');
}

console.log('PASS the version is exactly one step above the base, and the landing writes it when the tree carries another');
