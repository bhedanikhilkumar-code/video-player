// GUARD-BUDGET: 40 s
// Round w13, from main and w3's bundle rounds: a round that renames a bundle samples three guards, not eight.
//
// Eight guards that name an app bundle cost up to 85 s of a 116 s shell, on top of a 40 s gate, a 30 s round test and the merge -
// a bundle round took ~200 s and a shell that kills at 116 s never saw one land. w11 measures half of all attempts dying on
// timing. The risk a bundle rename carries is the NAME, so three guards that depend on it are the sample.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const LAND = path.join(ROOT, 'scripts', 'land.py');
const probe = [
  'import importlib.util, sys',
  'spec = importlib.util.spec_from_file_location("land", sys.argv[1])',
  'land = importlib.util.module_from_spec(spec); spec.loader.exec_module(land)',
  'if not hasattr(land, "guard_sample_cap"):',
  '    print("CAP-MISSING")',
  '    raise SystemExit(0)',
  'bundle = ["index.html", "app-1.80f61ad361.js", "app-1.9a0b1c2d3e.js", "scripts/bundles.manifest"]',
  'plain = ["assets/probe.js", "tests/probe.test.cjs"]',
  'print("BUNDLE %d" % land.guard_sample_cap(bundle, [bundle]))',
  'print("PLAIN %d" % land.guard_sample_cap(plain, [plain]))',
  ''
].join('\n');
const out = execFileSync('python3', ['-c', probe, LAND], { encoding: 'utf8', timeout: 30000 });
assert.ok(!/CAP-MISSING/.test(out),
  'the landing must know that a bundle round samples fewer guards - a bundle landing is ~200 s against a 116 s shell');
const bundle = Number((/BUNDLE (\d+)/.exec(out) || [])[1]);
const plain = Number((/PLAIN (\d+)/.exec(out) || [])[1]);
assert.equal(bundle, 3,
  'a round that renames a bundle must sample three guards: the risk is the name, and eight of them cost 85 s of a 116 s shell. '
  + 'The landing says: ' + out);
assert.equal(plain, 8, 'every other round keeps its eight: ' + out);

console.log('ok - a bundle round samples three guards, and every other round eight');
