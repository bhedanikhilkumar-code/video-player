// Round 13210 (w12): 45.8.1 reached main. A round wrote its own package.json, the landing kept those bytes because they
// differed from the base, and nothing looked at their shape - so a version with a patch step, which has no tag shape and no
// release path, was committed. The rule now lives where every gated tree passes: a tree whose version is not major.minor.0
// refuses before the commit, and this guard pins that refusal, the shapes it must accept, and the tree with no package at all
// (a fixture repo), which must not be refused for a file it does not have.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.join(__dirname, '..');

function drive(version) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vershape-'));
  if (version !== null) {
    fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'x', version }, null, 2) + '\n');
  }
  const script = `
import importlib.util, json, sys
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
code, said = 0, ""
try:
    out = m.check_version_shape(${JSON.stringify(dir)})
except SystemExit as e:
    code, out = e.code, None
print(json.dumps({"code": code, "version": out}))
`;
  const file = path.join(os.tmpdir(), 'vershape-' + process.pid + '-' + Math.random().toString(16).slice(2) + '.py');
  fs.writeFileSync(file, script);
  const out = execFileSync('python3', [file], { cwd: root, encoding: 'utf8' });
  return JSON.parse(out.trim().split('\n').pop());
}

// the shape the rule makes is accepted, and comes back so a caller can see what it read
for (const good of ['45.9.0', '46.0.0', '1.0.0', '120.3.0']) {
  const r = drive(good);
  assert.equal(r.code, 0, good + ' is accepted (' + JSON.stringify(r) + ')');
  assert.equal(r.version, good, 'and it is the version the check read (' + JSON.stringify(r) + ')');
}

// a version with no tag shape refuses - the case 45.8.1 created
for (const bad of ['45.8.1', '45.8', '45', 'v45.9.0', '45.9.0-beta']) {
  const r = drive(bad);
  assert.equal(r.code, 6, bad + ' refuses with exit 6 (' + JSON.stringify(r) + ')');
}

// a tree with no package.json is not refused for a file it does not have: the fixture repos landings are driven in have none
const none = drive(null);
assert.equal(none.code, 0, 'a tree with no package.json passes the check (' + JSON.stringify(none) + ')');
assert.equal(none.version, null, 'and the check reports that it read no version');

console.log('PASS a version with no tag shape refuses before the commit, and the shapes the rule makes are accepted');
