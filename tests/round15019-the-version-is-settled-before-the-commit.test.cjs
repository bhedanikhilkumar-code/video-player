// GUARD-BUDGET: 60 s
// Round w13, from main and three duplicates in one night (14774/14775, 14917/14855, 14876/15006): the version is settled against
// the live tags and claims just before the commit.
//
// A landing picks its number early, the fleet lands twenty times while it gates, and two rounds end up carrying one version - the
// tag goes to whichever merged first and the other merge is a release nobody can cut. The guard gives the landing a tree carrying
// a version a tag already names, and asks what it commits: the next free one, claimed, not the taken one.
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
    'if not hasattr(land, "settle_version_before_commit"):',
    '    print("SETTLE-MISSING")',
    '    raise SystemExit(0)',
    // the tree carries a version a tag already names
    'text = open("package.json", encoding="utf-8").read()',
    'text = re.sub(r\'("version"\\s*:\\s*")[^"]*(")\', lambda m: m.group(1) + "127.3.0" + m.group(2), text, count=1)',
    'open("package.json", "w", encoding="utf-8").write(text)',
    'land._CLAIMED_VERSION = "v127.3"',
    'land.tags_on_origin = lambda root: {"v127.3", "v127.2"}',
    'land.versions_claimed = lambda tok: {"v127.3"}',
    'land.token = lambda: "stub"',
    'land.next_version = lambda root, tok: "v127.4"',
    'land.package_version_key_at = lambda root, ref: "v127.2"',
    'claimed = []',
    'land.reserve_accepted_version = lambda root, b, v: claimed.append(v)',
    'land.settle_version_before_commit(".", base)',
    'print("NOW %s" % land.version_in_tree("."))',
    'print("CLAIMED %s" % (claimed,))',
    ''
  ].join('\n');
  const run = spawnSync('python3', ['-c', harness, LAND, fx.head], { cwd: fx.dir, encoding: 'utf8', timeout: 50000 });
  const said = String(run.stdout || '') + String(run.stderr || '');
  fs.writeFileSync(path.join(os.tmpdir(), 'r-settle-said.txt'), said);
  assert.ok(!/SETTLE-MISSING/.test(said),
    'the landing must ask whether the version it is about to commit is still free - 14876 and 15006 both carried 127.3.0');
  const now = (/NOW (\S+)/.exec(said) || [])[1];
  assert.ok(now, 'the landing must say what the tree carries now: ' + said.slice(-1200));
  assert.notEqual(now, '127.3.0',
    'a version a tag already names must not be committed again - the second merge is a release nobody can cut: ' + said.slice(-900));
  assert.match(said, /CLAIMED \['v127\.4'\]/,
    'and the version it takes instead must be claimed, so the next lane cannot take it too: ' + said.slice(-900));
} finally {
  try { fx.cleanup(); } catch (e) { /* already gone */ }
}

console.log('ok - a taken version is moved to the next free one before the commit');
