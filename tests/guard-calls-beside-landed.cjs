const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
assert.ok(src.includes('def calls_so_far('), 'the count is readable');
const landed = src.split('\n').filter(l => l.includes("'LANDED commit=%s"));
assert.ok(landed.length >= 2, 'both LANDED lines exist');
for (const l of landed) assert.ok(l.includes('API call(s) so far'), 'the LANDED line carries the count: ' + l.trim());
const probe = String.raw`
import sys
sys.path.insert(0, 'scripts')
import land
land._API_LOG_TOTAL = 7
assert land.calls_so_far() == 7, land.calls_so_far()
land._api_log_call('GET', '/repos/o/r/pulls/1')
assert land.calls_so_far() == 8, land.calls_so_far()
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 60000 });
assert.match(out, /ok/, out);
console.log('ok - the LANDED line says what the landing cost');
