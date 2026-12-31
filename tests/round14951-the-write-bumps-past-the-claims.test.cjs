// GUARD-BUDGET: 60 s
// Round w13, from main and 120.4.0 written by 14855 (06:04) and 14917 (06:05) an hour apart: the write bumps past the claims.
//
// put_version_in_tree decides the version the commit carries, and it read the tags on origin and the base's package.json - never
// the claims. refs/versions/v120.4 existed at 06:02:26 and both rounds wrote 120.4.0 over it. A ref is the only record of a
// version nobody has tagged yet, so it is exactly the record this write has to read. The guard holds a version in a ref, with no
// tag, and asks what the landing writes: it must be the next free one, not the one another lane is holding.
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
    'import importlib.util, json, sys',
    'spec = importlib.util.spec_from_file_location("land", sys.argv[1])',
    'land = importlib.util.module_from_spec(spec); spec.loader.exec_module(land)',
    'base = sys.argv[2]',
    // the world this asks about: no tags, one claim (a ref, no tag), and a tree that carries the claimed version
    'land.tags_on_origin = lambda root: set()',
    'land.versions_claimed = lambda tok: {"v120.4"}',
    'land.token = lambda: "stub"',
    // No REST from a guard: the write reserves the version it derives by POSTing a ref, and a real call here is an
    // unauthenticated request to GitHub (401) - the guard measured the network instead of the rule, which is how it went red.
    'land.api = lambda method, path, body=None, tok=None, quiet=False: {"object": {"sha": base}} if "/git/ref/heads/main" in path else ({"sha": "0" * 40} if path.endswith("/git/commits") else ({"commit": {"tree": {"sha": "0" * 40}}} if "/commits/" in path else {}))',
    'land.package_version_key_at = lambda root, ref: "v120.3"',
    'land.version_at_base = lambda root, ref: "120.3.0"',
    'land._CLAIMED_VERSION = "v120.4"',
    'land._ALLOCATED_VERSION = "v120.4"',
    'body = open("package.json", encoding="utf-8").read()',
    'import re',
    'body = re.sub(r\'("version"\\s*:\\s*")[^"]*(")\', lambda m: m.group(1) + "120.4.0" + m.group(2), body, count=1)',
    'open("package.json", "w", encoding="utf-8").write(body)',
    'land.put_version_in_tree(".", base)',
    'now = land.version_in_tree(".")',
    'print("WROTE %s" % now)',
    ''
  ].join('\n');
  const run = spawnSync('python3', ['-c', harness, LAND, fx.head], { cwd: fx.dir, encoding: 'utf8', timeout: 50000 });
  const said = String(run.stdout || '') + String(run.stderr || '');
  fs.writeFileSync(path.join(os.tmpdir(), 'r-writeclaims-said.txt'), said);
  const m = /WROTE (\S+)/.exec(said);
  assert.ok(m, 'the landing must say which version it wrote: ' + said.slice(-1200));
  assert.notEqual(m[1], '120.4.0',
    'the write must not spend a version another lane holds in a ref - 120.4.0 is claimed by refs/versions/v120.4, which is '
    + 'how 14855 and 14917 both carried it. The landing wrote: ' + m[1] + '. It said: ' + said.slice(-900));
  assert.match(m[1], /^120\.[5-9]\.0$|^12[1-9]\.\d\.0$/,
    'and the next free one is the one above the claim: ' + m[1]);
} finally {
  try { fx.cleanup(); } catch (e) { /* already gone */ }
}

console.log('ok - the version the landing writes is one no other lane holds');
