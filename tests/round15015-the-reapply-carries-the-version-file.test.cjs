// GUARD-BUDGET: 60 s
// Round w13, from main and w11's third attempt on 14907: the version file is carried even when there was nothing to write.
//
// A prep that writes the version itself leaves version_after_reapply with nothing to write, and it answered None - so the caller
// added nothing to the manifest, package.json stayed changed and uncarried, and the landing refused the tree it had just built:
// "the prepared tree has 1 changed path(s) this landing does not carry: package.json".
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { fixtureRepo } = require('./fixture-repo.cjs');

const ROOT = path.resolve(__dirname, '..');
const LAND = path.join(ROOT, 'scripts', 'land.py');
const fx = fixtureRepo();
try {
  const harness = [
    'import importlib.util, re, sys',
    'spec = importlib.util.spec_from_file_location("land", sys.argv[1])',
    'land = importlib.util.module_from_spec(spec); spec.loader.exec_module(land)',
    'base = sys.argv[2]',
    // the tree a prep leaves: package.json already carries the version this landing was given
    'text = open("package.json", encoding="utf-8").read()',
    'text = re.sub(r\'("version"\\s*:\\s*")[^"]*(")\', lambda m: m.group(1) + "127.3.0" + m.group(2), text, count=1)',
    'open("package.json", "w", encoding="utf-8").write(text)',
    'land._CLAIMED_VERSION = "v127.3"',
    'land._ALLOCATED_VERSION = "v127.3"',
    'got = land.version_after_reapply(".", base, ["package.json"], [], [], "v127.3")',
    'print("RETURNED %r" % (got,))',
    ''
  ].join('\n');
  const run = spawnSync('python3', ['-c', harness, LAND, fx.head], { cwd: fx.dir, encoding: 'utf8', timeout: 50000 });
  const said = String(run.stdout || '') + String(run.stderr || '');
  fs.writeFileSync(path.join(os.tmpdir(), 'r-reapplycarry-said.txt'), said);
  const m = /RETURNED (.*)/.exec(said);
  assert.ok(m, 'the re-apply must say what the commit should carry: ' + said.slice(-1200));
  assert.match(m[1], /package\.json/,
    'when the tree already carries the version, the file the commit must carry is package.json - returning nothing leaves it '
    + 'changed and uncarried, and the landing refuses its own tree (w11 on 14907): ' + m[1]);
} finally {
  try { fx.cleanup(); } catch (e) { /* already gone */ }
}

console.log('ok - the re-apply carries package.json even when it wrote nothing');
