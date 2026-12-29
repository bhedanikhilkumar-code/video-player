// GUARD-BUDGET: 60 s
// Round w13, from main and w24's three attempts: the rebuilt module declares package.json by its base hash, not as a whole file.
//
// land.py rebuilds the patch module inside the lock, from the tree it will gate. mkpatch writes a whole-file pair and a body
// copy for every file it is given, and package.json's copy drops the base's version line - a removal no patch script carries -
// so the gate refused the module the landing had just built for itself: "declares package.json as a whole file, and the copy
// it carries drops a line no patch script accounts for". w24's prep stripped that line by hand and the rebuild put it back,
// three attempts running, and any round that names package.json in --files was one rebuild away from the same refusal.
//
// The guard builds the case the rebuild sees - a tree whose package.json carries a new version - runs the landing's own
// rebuild, and asks what the module declares for package.json: a base hash, and no whole-file pair whose copy would drop the
// version line.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { fixtureRepo } = require('./fixtureRepoMock.cjs'.replace('fixtureRepoMock.cjs', 'fixture-repo.cjs'));

const ROOT = path.resolve(__dirname, '..');
const LAND = path.join(ROOT, 'scripts', 'land.py');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'r-versiondecl-'));
const fx = fixtureRepo();
try {
  const mod = path.join(dir, 'mod.py');
  fs.writeFileSync(mod, '# the module the rebuild replaces\n');
  const harness = [
    'import importlib.util, re, sys',
    'spec = importlib.util.spec_from_file_location("land", sys.argv[1])',
    'land = importlib.util.module_from_spec(spec); spec.loader.exec_module(land)',
    'base, mod = sys.argv[2], sys.argv[3]',
    // the tree the rebuild sees: package.json carries a new version, and the round names it
    'text = open("package.json", encoding="utf-8").read()',
    'm = re.search(r\'"version"\\s*:\\s*"(\\d+)\\.(\\d+)\\.0"\', text)',
    'major, minor = int(m.group(1)), int(m.group(2))',
    'nxt = "%d.0.0" % (major + 1) if minor >= 9 else "%d.%d.0" % (major, minor + 1)',
    'text = re.sub(r\'("version"\\s*:\\s*")[^"]*(")\', lambda x: x.group(1) + nxt + x.group(2), text, count=1)',
    'open("package.json", "w", encoding="utf-8").write(text)',
    'land.refresh_patch_module(".", base, ["package.json"], [], mod)',
    'said = open(mod, encoding="utf-8").read()',
    'whole = [l for l in said.splitlines() if l.startswith("WHOLEFILE_") and "package.json" in l]',
    'based = [l for l in said.splitlines() if l.startswith("BASEFILE_") and "package.json" in l]',
    'print("DECLARED whole=%d base=%d" % (len(whole), len(based)))',
    ''
  ].join('\n');
  const run = spawnSync('python3', ['-c', harness, LAND, fx.head, mod], { cwd: fx.dir, encoding: 'utf8', timeout: 50000 });
  const said = String(run.stdout || '') + String(run.stderr || '');
  fs.writeFileSync(path.join(os.tmpdir(), 'r-versiondecl-said.txt'), said);
  const m = /DECLARED whole=(\d+) base=(\d+)/.exec(said);
  assert.ok(m, 'the rebuild must produce a module for package.json: ' + said.slice(-1200));
  assert.equal(Number(m[1]), 0,
    'the rebuilt module must not declare package.json as a whole file - its copy drops the base\'s version line, which no '
    + 'patch script carries, and the gate refuses the module the landing built for itself (w24, three attempts): '
    + said.slice(-900));
  assert.ok(Number(m[2]) >= 1,
    'and it must declare package.json by its base hash, or the gate has nothing that authors the file: ' + said.slice(-900));
} finally {
  try { fx.cleanup(); } catch (e) { /* already gone */ }
}

console.log('ok - the rebuilt module declares package.json by its base hash');
