// GUARD-BUDGET: 60 s - two strips of a synthetic source and one of a changed source on this box at 2026-12-27 05:2x.
// Round 14896 (lane queue): the strip remembers the bytes it produced for a source, so the same bundle is stripped once.
//
// Measured on the tip (2026-12-27): stripJs over the 12 MB bundle is 1.7 s of the package build's 3.2 s, and the build is
// paid per tree - so a round re-applied on a moved base (which tonight happened to almost every landing) strips the same
// bytes again. The strip is a pure function of the source, so its output is cached in the repository's git directory,
// keyed by the source's own hash; the cache lives there rather than in the tree so every worktree shares it.
//
// The guard strips one source twice (the second must come from the cache, must be byte-identical, and must be much faster)
// and then a changed source (which must miss and produce its own output).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = process.env.VP_ROOT || path.resolve(__dirname, '..');
const cacheDir = fs.mkdtempSync(path.join(os.tmpdir(), 'strip-cache-'));
process.env.VP_STRIP_CACHE = cacheDir;
const { stripJs } = require(path.join(root, 'scripts', 'strip-script.mjs'));

// a source big enough that a strip takes long enough to tell a cache hit from a real strip
const body = Array.from({ length: 4000 }, (_, i) => `// comment ${i} ${'x'.repeat(40)}\nfunction f${i}(a) { return a + ${i}; }`).join('\n');
const src = body + '\n';

const t1 = Date.now(); const a = stripJs(src, 'probe-a.js'); const cold = Date.now() - t1;
const t2 = Date.now(); const b = stripJs(src, 'probe-a.js'); const warm = Date.now() - t2;
assert.deepEqual(b, a, 'the cached strip is identical to the first one, line map included');
assert.ok(warm < Math.max(5, cold / 4), 'and comes from the cache: ' + cold + ' ms cold, ' + warm + ' ms warm');
assert.ok(a.code.length < src.length, 'the strip really removed something: ' + src.length + ' -> ' + a.code.length);
assert.ok(a.lineMap.length > 100, 'and kept the line map the build writes as its source map: ' + a.lineMap.length + ' lines');

const t3 = Date.now(); const c = stripJs(src + '\n// one more comment\n', 'probe-a.js'); const changed = Date.now() - t3;
assert.notEqual(c.code, a.code, 'a changed source is stripped again, not answered from the cache');
assert.ok(changed >= Math.min(cold / 4, 1), 'and that one was real work: ' + changed + ' ms');

// The cache must not grow without bound: the bundle changes most rounds, so only the newest few are kept.
for (let i = 0; i < 8; i++) stripJs(src + '\n// variant ' + i + '\n', 'probe-a.js');
const kept = fs.readdirSync(cacheDir).length;
assert.ok(kept <= 6, 'the cache keeps only the newest few entries, not every bundle ever stripped: ' + kept + ' files');

fs.rmSync(cacheDir, { recursive: true, force: true });
console.log('ok - ' + cold + ' ms cold, ' + warm + ' ms cached, ' + changed + ' ms changed, ' + kept + ' entries kept');
