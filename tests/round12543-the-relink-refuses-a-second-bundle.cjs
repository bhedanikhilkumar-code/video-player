// Round 12541 (w15): the relink refuses a tree that already carries two bundles.
//
// Round 12530's landing ran its prep twice - a call killed at the wall whose land.py kept running, and a second attempt beside
// it - so the first run's renamed bundle was left behind as an untracked file while the second run made another one, and the
// commit swept the orphan in. check-bundles then failed for every lane until it was deleted. The relink now refuses to run in
// a tree with a second bundle in it, which turns that into one line at the prep.
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const makeTree = (bundles) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'relink-'));
  fs.mkdirSync(path.join(dir, 'scripts'));
  fs.copyFileSync(path.join(root, 'scripts', 'vp-relink.cjs'), path.join(dir, 'scripts', 'vp-relink.cjs'));
  const body = 'console.log("x");\n';
  bundles.forEach((name, i) => fs.writeFileSync(path.join(dir, name), body + '// ' + i + '\n'));
  fs.writeFileSync(path.join(dir, 'index.html'), '<script src="' + bundles[0] + '"></script>');
  fs.writeFileSync(path.join(dir, 'scripts', 'bundles.manifest'), '');
  return dir;
};
const run = (dir, name) => spawnSync('node', [path.join(dir, 'scripts', 'vp-relink.cjs'), name], { encoding: 'utf8' });

// two bundles: refuse, name the stray, and leave the tree alone
const two = makeTree(['app-1.aaaaaaaaaa.js', 'app-1.bbbbbbbbbb.js']);
const before = fs.readdirSync(two).sort();
const refused = run(two, 'app-1.aaaaaaaaaa.js');
assert.strictEqual(refused.status, 2, 'the relink ran in a tree with two bundles: ' + JSON.stringify(refused.stdout));
assert.ok(/already carries 1 other bundle/.test(refused.stderr), 'the refusal does not name the stray: ' + JSON.stringify(refused.stderr));
assert.ok(refused.stderr.includes('app-1.bbbbbbbbbb.js'), 'the refusal does not name which file is the stray: ' + JSON.stringify(refused.stderr));
assert.deepStrictEqual(fs.readdirSync(two).sort(), before, 'the refusal changed the tree');

// one bundle: it relinks, as it always did
const one = makeTree(['app-1.aaaaaaaaaa.js']);
const ok = run(one, 'app-1.aaaaaaaaaa.js');
assert.strictEqual(ok.status, 0, 'the relink refused a tree with one bundle: ' + JSON.stringify(ok.stderr));
const after = fs.readdirSync(one).filter((f) => /^app-1\.[0-9a-f]{10}\.js$/.test(f));
assert.strictEqual(after.length, 1, 'the relink left ' + after.length + ' bundles behind: ' + JSON.stringify(after));

console.log('PASS round12543: two bundles in the tree is refused by name and nothing is touched; one bundle still relinks to exactly one');
