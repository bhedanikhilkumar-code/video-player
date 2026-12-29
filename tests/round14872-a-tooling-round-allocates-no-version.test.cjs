// GUARD-BUDGET: 30 s
// Round 14872 (w13), from main and w10: a tooling round allocates no version.
//
// A tooling round publishes nothing - it declares no package.json and cuts no tag - so an allocation it never uses only fills
// refs/versions and moves the number past a version nobody published. The next round that does publish then starts one higher
// for no reason, and every ref a lane reads is one more number that looks taken.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..');
const driver = `
import sys
sys.path.insert(0, ${JSON.stringify(path.join(ROOT, 'scripts'))})
import land
calls = []
land.claim_version = lambda tok, root, number, lane, why='': (calls.append(number), 'v117.9')[1]
land._TOOLING = True
tooling = land.allocate_version_if_needed('t', '/tmp', 99595, 'w13', ['scripts/land.py'], None)
land._TOOLING = False
real = land.allocate_version_if_needed('t', '/tmp', 99595, 'w13', ['app-1.abcdef.js'], None)
print('RESULT', tooling, real, calls)
`;
const out = execFileSync('python3', ['-c', driver], { encoding: 'utf8' });
const m = out.match(/RESULT \((.*?)\) \((.*?)\) (\[.*\])/);
assert.ok(m, 'the probe should print its result: ' + out.slice(-300));
assert.equal(m[1], "None, 'none'", 'a tooling round must allocate nothing - it publishes nothing, and a ref it never uses moves the number past a version nobody published');
assert.equal(m[2], "'v117.9', 'allocated'", 'a round that carries app code still allocates, and that is the case this must not break');
assert.equal(m[3], '[99595]', 'and the allocation is the only one that touched the claim');
console.log('ok - a tooling round allocates no version, and a round with app code still does');
