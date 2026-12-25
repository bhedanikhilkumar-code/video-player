// Round 13317 (w12): "tooling declares no version" was a habit in a prep, not a rule in the landing, and today it failed
// the way a habit does - every tooling round this lane landed carried a version, and two of them (v49.0 on a note-only round
// and v49.3 on 13292) cut tags that mean nothing. The gate now refuses both shapes by name: a changed set with no player
// source in it may not declare package.json, and a round that says it is tooling may not declare one either. A change that
// really does touch the player still derives its version - that control is here so the rule cannot quietly eat a real round.
// The surface is derived by inversion, not listed: a Pages project with no build step serves the repository root, so a
// path is tooling only when it sits under a tooling directory or is a root file only developers read. A new directory is
// visible until someone says otherwise, which is the direction that costs a version instead of a meaningless tag.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.join(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(root, 'scripts', 'land.py');

function repo(baseVersion, treeVersion) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tooling-'));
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

function drive(dir, base, { files, declares, tooling }) {
  const script = `
import importlib.util, json
spec = importlib.util.spec_from_file_location("land", ${JSON.stringify(LAND)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
m._DECLARES_VERSION = ${declares ? 'True' : 'False'}
m._FILES = ${JSON.stringify(files)}
m._TOOLING = ${tooling ? 'True' : 'False'}
code, out = 0, None
try:
    out = m.check_version_step(${JSON.stringify(dir)}, ${JSON.stringify(base)})
except SystemExit as e:
    code = e.code
print(json.dumps({"code": code, "version": out}))
`;
  const file = path.join(os.tmpdir(), 'tooling-' + process.pid + '-' + Math.random().toString(16).slice(2) + '.py');
  fs.writeFileSync(file, script);
  const out = execFileSync('python3', [file], { cwd: root, encoding: 'utf8' });
  const json = JSON.parse(out.trim().split('\n').pop());
  json.stderr = out;
  return json;
}

const TOOLING_SET = ['scripts/land.py', 'docs/lane-notes/launching.md', 'tests/round13317-x.test.cjs'];
const TOOLING_METADATA = ['package.json', 'README.md', 'rounds/NUMBERS.md', '.github/workflows/ci.yml'];

// 1. a tooling-shaped change that declares a version is refused, and the refusal names what is missing
{
  const r = repo('49.3.0', '49.4.0');
  const out = drive(r.dir, r.base, { files: TOOLING_SET, declares: true, tooling: false });
  assert.equal(out.code, 6, 'a tooling change that declares package.json is refused (' + JSON.stringify(out.code) + ')');
  assert.match(out.stderr, /nothing in its changed set is a file a person using the player can see/,
    'and it says which condition failed (' + out.stderr.slice(-300) + ')');
}

// 2. a round that says it is tooling and declares a version anyway is refused, by the other name
{
  const r = repo('49.3.0', '49.4.0');
  const out = drive(r.dir, r.base, { files: TOOLING_SET, declares: true, tooling: true });
  assert.equal(out.code, 6, '--tooling with package.json is refused (' + JSON.stringify(out.code) + ')');
  assert.match(out.stderr, /declared tooling \(--tooling\) and it declares package\.json anyway/,
    'and the refusal names the contradiction (' + out.stderr.slice(-300) + ')');
}

// 2b. root metadata is tooling too, so a round that only touches it and declares a version is refused the same way
{
  const r = repo('49.3.0', '49.4.0');
  const out = drive(r.dir, r.base, { files: TOOLING_METADATA, declares: true, tooling: false });
  assert.equal(out.code, 6, 'a round touching only root metadata and declaring a version is refused (' + JSON.stringify(out.code) + ')');
}

// 3. a tooling round that declares no version passes, and says so rather than warning
{
  const r = repo('49.3.0', '49.3.0');
  const out = drive(r.dir, r.base, { files: TOOLING_SET, declares: false, tooling: true });
  assert.equal(out.code, 0, 'a tooling round with no version passes (' + JSON.stringify(out) + ')');
  assert.match(out.stderr, /this round is tooling \(--tooling\): it declares no package\.json/,
    'and the landing says it is tooling (' + out.stderr.slice(-300) + ')');
  assert.doesNotMatch(out.stderr, /WARNING this landing does not declare package\.json/,
    'without the warning a forgotten version would get (' + out.stderr.slice(-300) + ')');
}

// 4. the control: a change a person could see derives its version exactly as before. The list is deliberately wider than the
// files a player change usually touches: the build output, the Pages config, a server path and an unknown directory are all
// visible, which is the conservative direction
for (const served of ['index.html', 'app-1.523213663b.js', 'assets/3-demo.gif', 'dist/video-player/index.html',
                      '_headers', '_redirects', 'server/x.js', 'newdir/thing.txt']) {
  const r = repo('49.3.0', '49.4.0');
  const out = drive(r.dir, r.base, { files: [served, 'scripts/land.py'], declares: true, tooling: false });
  assert.equal(out.code, 0, 'a round carrying ' + served + ' derives its version (' + JSON.stringify(out) + ')');
  assert.equal(out.version, '49.4.0', 'and it is the step above the base (' + JSON.stringify(out) + ')');
}

console.log('PASS a tooling change declares no version, a tooling round cannot declare one, and a round that touches the player still gets its version');
