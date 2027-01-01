// GUARD-BUDGET: 60 s
// Round 16799 (w4): the version a landing writes is free against origin/main NOW, not against its base.
//
// Two merges carried 532.9.0 on 31 December, and two carried 466.9.0 earlier the same day: every lane bumps from its own base,
// so two lanes that start from the same base write the same number, and a tag can name only one of the two merges. The write
// read the tags, the claims and the BASE's package.json - never the tip. This drives it with the tip carrying the very version
// the landing was given: the number it writes must be above it.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { fixtureRepo } = require('./fixture-repo.cjs');

const ROOT = path.resolve(__dirname, '..');
const LAND = path.join(ROOT, 'scripts', 'land.py');
const fx = fixtureRepo();
try {
  const git = (...a) => execFileSync('git', a, { cwd: fx.dir, encoding: 'utf8' }).trim();
  // another lane has landed the version this round was given: origin/main carries 532.9.0, the base carries 532.8.0
  const pkg = path.join(fx.dir, 'package.json');
  fs.writeFileSync(pkg, fs.readFileSync(pkg, 'utf8').replace(/("version"\s*:\s*")[^"]*(")/, '$1532.8.0$2'));
  git('add', 'package.json');
  git('commit', '-q', '-m', 'the base carries 532.8.0');
  const base = git('rev-parse', 'HEAD');
  fs.writeFileSync(pkg, fs.readFileSync(pkg, 'utf8').replace(/("version"\s*:\s*")[^"]*(")/, '$1532.9.0$2'));
  git('add', 'package.json');
  git('commit', '-q', '-m', 'another lane landed 532.9.0');
  git('update-ref', 'refs/remotes/origin/main', git('rev-parse', 'HEAD'));
  // the round's own tree stands on the base and carries the number it was given
  git('reset', '-q', '--hard', base);
  fs.writeFileSync(pkg, fs.readFileSync(pkg, 'utf8').replace(/("version"\s*:\s*")[^"]*(")/, '$1532.9.0$2'));

  const harness = [
    'import importlib.util, sys',
    'spec = importlib.util.spec_from_file_location("land", sys.argv[1])',
    'land = importlib.util.module_from_spec(spec); spec.loader.exec_module(land)',
    'base = sys.argv[2]',
    'land.tags_on_origin = lambda root: set()',
    'land.versions_claimed = lambda tok: set()',
    'land.token = lambda: "stub"',
    'land.api = lambda method, path, body=None, tok=None, quiet=False: {"object": {"sha": base}} if "/git/ref/heads/main" in path else ({"sha": "0" * 40} if path.endswith("/git/commits") else ({"commit": {"tree": {"sha": "0" * 40}}} if "/commits/" in path else {}))',
    'land._CLAIMED_VERSION = "v532.9"',
    'land._ALLOCATED_VERSION = "v532.9"',
    'land.put_version_in_tree(".", base)',
    'print("WROTE %s" % land.version_in_tree("."))',
    ''
  ].join('\n');
  const run = require('node:child_process').spawnSync('python3', ['-c', harness, LAND, base],
    { cwd: fx.dir, encoding: 'utf8', timeout: 50000, env: fx.env });
  const said = String(run.stdout || '') + String(run.stderr || '');
  fs.writeFileSync(path.join(require('node:os').tmpdir(), 'r-versiondup-said.txt'), said);
  const m = /WROTE (\S+)/.exec(said);
  assert.ok(m, 'the landing must say which version it wrote: ' + said.slice(-1200));
  assert.notEqual(m[1], '532.9.0',
    'the tip already carries 532.9.0, so a second merge carrying it is a version no tag can name - two merges did exactly that '
    + 'today. The landing wrote: ' + m[1]);
  assert.match(m[1], /^53[3-9]\.\d+\.0$|^5[4-9]\d\.\d+\.0$/,
    'and the number it writes must be above the tip: ' + m[1]);
} finally {
  try { fx.cleanup(); } catch (e) { /* already gone */ }
}

console.log('ok - the version a landing writes is free against origin/main, not against its base');
