// GUARD-BUDGET: 30 s - parses the page's blocks twice and a broken copy once on this box at 2026-12-27 05:0x.
// Round 14858 (lane queue): the static suite parses the page's inline blocks in one pass, and still names the one that
// does not parse.
//
// Measured on the tip (2026-12-27, scripts/ci-static.test.cjs): 118 blocks, each proved by its own `node --check` child
// with a temp directory and a written file - about 2.5 s of an 8 s suite on an idle box, and the process spawn is what
// grows on a contended one. The same proof in this process takes about 40 ms.
//
// The guard holds both halves of the claim: the page's blocks parse in one pass, quickly; and a block that does not parse
// is still reported, with its number, so the faster path cannot quietly stop checking.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = process.env.VP_ROOT || path.resolve(__dirname, '..');
// the suite must go through the one-pass helper, and must no longer spawn a child per block
const suite = fs.readFileSync(path.join(root, 'scripts', 'ci-static.test.cjs'), 'utf8');
assert.ok(/require\('\.\/inline-block-parse\.cjs'\)/.test(suite), 'the static suite parses the blocks through scripts/inline-block-parse.cjs, not one child per block');
assert.ok(!/execFileSync\(process\.execPath, \['--check'/.test(suite), 'and the per-block `node --check` child is gone from the suite');
const { parseAll, blocks } = require(path.join(root, 'scripts', 'inline-block-parse.cjs'));
// Round 15069 (w4): the blocks are numbered on the page as it sits on disk, read through the helper
const html = require('./page-source.cjs').raw(root);

const started = Date.now();
const all = parseAll(html);
const ms = Date.now() - started;
assert.ok(all.length > 50, 'the page really carries its blocks: ' + all.length);
const bad = all.filter((b) => b.error);
assert.deepEqual(bad, [], 'every block parses: ' + JSON.stringify(bad.slice(0, 2)));
assert.ok(ms < 2000, 'and they parse in one pass, not one child per block: ' + ms + ' ms');

// a block that does not parse is still caught, and still named by its number
const broken = html.replace('</body>', '<script>function broken( {</script></body>');
const after = parseAll(broken);
const caught = after.filter((b) => b.error);
assert.equal(caught.length, 1, 'one broken block is caught: ' + JSON.stringify(caught.map((b) => b.n)));
assert.equal(caught[0].n, blocks(broken).length, 'and it is named by its own number: ' + caught[0].n);

// a module block keeps the check that can take one
const withModule = html.replace('</body>', '<script type="module">export const x = ;</script></body>');
const mod = parseAll(withModule).filter((b) => b.error);
assert.equal(mod.length, 1, 'a broken module block is caught too: ' + JSON.stringify(mod.map((b) => b.n)));

console.log('ok - ' + all.length + ' blocks in ' + ms + ' ms; a broken one still named (' + caught[0].n + ')');
