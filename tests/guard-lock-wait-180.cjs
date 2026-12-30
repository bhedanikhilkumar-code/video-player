const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
assert.ok(/LOCK_WAIT = int\(os\.environ\.get\('VP_LOCK_WAIT', '180'\)\)/.test(src), 'the lock wait is 180 s by default');
assert.ok(src.includes('the landing lock is busy - another lane holds it'), 'a held lock reads as busy, not as a fault');
const probe = String.raw`
import os, sys
os.environ.pop('VP_LOCK_WAIT', None)
sys.path.insert(0, 'scripts')
import land
assert land.LOCK_WAIT == 180, land.LOCK_WAIT
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 60000 });
assert.match(out, /ok/, out);
console.log('ok - the lock wait is 180 s and the lock reads as busy');
