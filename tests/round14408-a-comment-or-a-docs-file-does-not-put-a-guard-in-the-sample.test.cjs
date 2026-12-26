// Round w13: a mention in a comment, or of a docs file, does not put a guard in the sample.
//
// w3 measured it: a round with two files drew 70 guards, because docs/lane-notes/w3.md's name appears in comments, synthetic
// module strings and assertion lists across the suite - and no change to a docs file can break those guards.
//
// This asserts the two decisions directly: which landing files are match keys at all, and what a comment leaves behind.
const assert = require('node:assert');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const LAND = path.join(ROOT, 'scripts', 'land.py');

const probe = `
import importlib.util
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(LAND)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
keys = [f for f in ('docs/lane-notes/w3.md', 'rounds/NUMBERS.md', 'docs/lane-notes.md', 'package.json',
                    'scripts/land.py', 'app-1.js', 'tests/x.test.cjs')
        if not m.guard_match_ignores(f)]
print('KEYS ' + ','.join(keys))
src = "// docs/lane-notes/w3.md with this rounds numbers" + chr(10) + \\
      "const m = 'docs/lane-notes/w3.md';" + chr(10) + \\
      "/* app-1.js is mentioned here only */" + chr(10) + \\
      "require('app-1.js');" + chr(10)
out = m.strip_comments(src)
print('STRIPPED ' + out.replace(chr(10), ' | '))
`;
const r = spawnSync('python3', ['-c', probe], { cwd: ROOT, encoding: 'utf8' });
const out = (r.stdout || '') + (r.stderr || '');
assert.strictEqual(r.status, 0, 'the helpers ran: ' + out.slice(-300));

const keys = (out.match(/KEYS (.*)/) || [])[1] || '';
assert.doesNotMatch(keys, /docs\/|rounds\/|package\.json/, 'docs, the ledger and the manifest are not match keys:\n' + keys);
assert.match(keys, /scripts\/land\.py/, 'while real source and test files still are:\n' + keys);

const stripped = (out.match(/STRIPPED (.*)/) || [])[1] || '';
assert.doesNotMatch(stripped, /with this rounds numbers/, 'a comment is gone from the match text:\n' + stripped);
assert.doesNotMatch(stripped, /mentioned here only/, 'and so is a block comment:\n' + stripped);
assert.match(stripped, /'docs\/lane-notes\/w3\.md'/, 'while a path a guard really carries in a string stays:\n' + stripped);
assert.match(stripped, /app-1\.js/, 'and real code stays:\n' + stripped);

console.log('PASS a comment or a docs file does not put a guard in the sample');
