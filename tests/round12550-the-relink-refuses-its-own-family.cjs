// Round 12545 (w15): the relink refuses a bundle index.html does not name, and nothing else.
//
// Round 12543 added the refusal and filtered on every app-<n> bundle, but this repo carries app-1 through app-5 with index.html
// naming all five - so on a clean checkout it refused every app-1 round in the fleet. A stray is a second bundle of the same
// family as the one being relinked. Both halves are held here: five bundles named by index.html must relink app-1, and two
// app-1 bundles, one of them unnamed by the page, must still be refused by name.
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const makeTree = (bundles, named) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'relink-'));
  fs.mkdirSync(path.join(dir, 'scripts'));
  fs.copyFileSync(path.join(root, 'scripts', 'vp-relink.cjs'), path.join(dir, 'scripts', 'vp-relink.cjs'));
  bundles.forEach((name, i) => fs.writeFileSync(path.join(dir, name), 'console.log("x");\n// ' + i + '\n'));
  const referenced = named === undefined ? bundles : bundles.slice(0, named);
  fs.writeFileSync(path.join(dir, 'index.html'), referenced.map((b) => '<script src="' + b + '"></script>').join('\n'));
  fs.writeFileSync(path.join(dir, 'scripts', 'bundles.manifest'), '');
  return dir;
};
const run = (dir, name) => spawnSync('node', [path.join(dir, 'scripts', 'vp-relink.cjs'), name], { encoding: 'utf8' });

// the real shape of this repo: five bundles, index.html naming all five - app-1 must relink
const five = makeTree(['app-1.aaaaaaaaaa.js', 'app-2.bbbbbbbbbb.js', 'app-3.cccccccccc.js', 'app-4.dddddddddd.js', 'app-5.eeeeeeeeee.js']);
const ok = run(five, 'app-1.aaaaaaaaaa.js');
assert.strictEqual(ok.status, 0, 'the relink refused a clean five-bundle tree: ' + JSON.stringify(ok.stderr));
const after = fs.readdirSync(five).filter((f) => /^app-1\.[0-9a-f]{10}\.js$/.test(f));
assert.strictEqual(after.length, 1, 'the relink left ' + after.length + ' app-1 bundles behind: ' + JSON.stringify(after));
assert.strictEqual(fs.readdirSync(five).filter((f) => /^app-2\./.test(f)).length, 1, 'the relink touched another family');

// the case 12543 was written for: a second app-1 bundle must still be refused, by name
// the page names only the first: the second is the orphan shape 12530 left behind
const two = makeTree(['app-1.aaaaaaaaaa.js', 'app-1.ffffffffff.js'], 1);
const before = fs.readdirSync(two).sort();
const refused = run(two, 'app-1.aaaaaaaaaa.js');
assert.strictEqual(refused.status, 2, 'the relink ran in a tree with two app-1 bundles: ' + JSON.stringify(refused.stdout));
assert.ok(refused.stderr.includes('app-1.ffffffffff.js'), 'the refusal does not name the stray: ' + JSON.stringify(refused.stderr));
assert.ok(/does not name/.test(refused.stderr), 'the refusal does not say what makes it a stray: ' + JSON.stringify(refused.stderr));
assert.deepStrictEqual(fs.readdirSync(two).sort(), before, 'the refusal changed the tree');

console.log('PASS round12550: five bundles named by index.html relink app-1 to exactly one, and a second app-1 bundle is still refused by name');
