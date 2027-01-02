// GUARD-BUDGET: 150 s
// Round w13, from main and w11's 14907: the gate has to hear which files the lander wrote itself.
//
// A lane that lands its own version bump was refused on the first try. The lander writes package.json's version on the tree
// it commits, and the gate's rule 3 read that file as a change the patch never made - w11's 14907 was refused with
// "unauthored removal in package.json: version 119.9.0" after the landing wrote 120.1.0. 14901 taught the gate to take the
// files the lander wrote through PREPUSH_LANDER_WRITES, and to accept one of them only when its whole diff against the base
// is the version line; nothing in land.py named it, so the hole stayed open.
//
// The guard asks the gate itself, in the two cases main named: the lander's write is only the version line, and it is the
// version line plus one more. It runs the landing's own gate function against a fixture of this repo, so the gate is the
// real one, and the land.py it calls is the one this round changes - which is why it is worth running inside the landing
// too, not only in the sweep.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { fixtureRepo } = require('./fixture-repo.cjs');

const ROOT = path.resolve(__dirname, '..');
const LAND = path.join(ROOT, 'scripts', 'land.py');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'r-landerwrites-'));

// One case: the lander's own version write on a tree of this repo, then the landing's gate function, run for real.
// `extra` adds one more line to package.json, which is a lander write that carried something a version is not.
// The gate runs this repository's own static checks, and one of them builds the package - which needs the devDependencies
// (acorn) that a real worktree has and a bare fixture does not. Without them the gate refuses for the box's sake and the probe
// measures the environment instead of the rule, which is what made this guard red on a tree where the rule holds.
function depsWithAcorn() {
  const cands = [process.env.VP_NODE_PATH, path.join(ROOT, 'node_modules'), '/tmp/deps4/node_modules'].filter(Boolean);
  for (const c of cands) {
    for (const d of String(c).split(':')) {
      if (d && fs.existsSync(path.join(d, 'acorn'))) return d;
    }
  }
  return null;
}

function probe(extra) {
  const fx = fixtureRepo();
  try {
    const deps = depsWithAcorn();
    const nm = path.join(fx.dir, 'node_modules');
    if (deps && !fs.existsSync(nm)) {
      try { fs.symlinkSync(deps, nm, 'dir'); } catch (e) { /* a fixture that already has one, or a box without symlinks */ }
    }
    const harness = [
      'import importlib.util, os, re, sys',
      'spec = importlib.util.spec_from_file_location("land", sys.argv[1])',
      'land = importlib.util.module_from_spec(spec); spec.loader.exec_module(land)',
      'base, extra = sys.argv[2], sys.argv[3] == "extra"',
      'v = land.version_at_base(".", base)',
      'key = land.version_key(".".join(str(v).split(".")[:2]))',
      'want = land.bump_version("v%d.%d" % key)',
      'want = (want[1:] if want.startswith("v") else want) + ".0"',
      'body = open("package.json", encoding="utf-8").read()',
      'body = re.sub(r\'("version"\\s*:\\s*")[^"]*(")\', lambda m: m.group(1) + want + m.group(2), body, count=1)',
      'if extra: body = body.replace(\'"version"\', \'"probe": "1",\\n  "version"\', 1)',
      'open("package.json", "w", encoding="utf-8").write(body)',
      'land._CLAIMED_VERSION = want',
      'print("probe: the tree carries the lander\\\'s version %s%s" % (want, " plus one more line" if extra else ""))',
      'try:',
      '    land.gate_tree(".", base, [], [], dict(os.environ), "the prepared tree", timeout=120)',
      '    print("PROBE-PASS")',
      'except SystemExit as e:',
      '    print("PROBE-REFUSED %s" % e.code)',
      ''
    ].join('\n');
    const run = spawnSync('python3', ['-c', harness, LAND, fx.head, extra ? 'extra' : 'version'],
      { cwd: fx.dir, encoding: 'utf8', timeout: 140000,
        env: { ...fx.env, NODE_PATH: path.join(ROOT, 'node_modules') } });
    const said = String(run.stdout || '') + String(run.stderr || '');
    fs.writeFileSync(path.join(dir, extra ? 'extra.txt' : 'version.txt'), said);
    return said;
  } finally {
    try { fx.cleanup(); } catch (e) { /* already gone */ }
  }
}

const versionOnly = probe(false);
assert.match(versionOnly, /PROBE-PASS/,
  'a lander write whose whole diff is the version line must pass the gate - without that a lane cannot land its own '
  + 'version bump, which is how w11\'s 14907 was refused: ' + versionOnly.slice(-1600));

const withExtra = probe(true);
assert.match(withExtra, /PROBE-REFUSED/,
  'a lander write that carried another line must be refused by name - a version is not a licence to change anything else: '
  + withExtra.slice(-1200));
assert.match(withExtra, /package\.json/,
  'and the refusal must name the file: ' + withExtra.slice(-1200));

console.log('ok - the gate takes the lander\'s version line and refuses anything more');
