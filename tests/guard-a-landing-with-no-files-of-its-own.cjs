// GUARD-BUDGET: 60 s
// Round 153xx (w13), from main and w10's 15418: a landing whose file list comes from its prep must not die before the prep runs.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const probe = `
import os, types
m = types.ModuleType('land')
m.__file__ = os.path.join(os.getcwd(), 'scripts', 'land.py')
exec(compile(open(m.__file__, encoding='utf-8').read(), m.__file__, 'exec'), m.__dict__)

# The file list a --files-from-prep landing has before its prep runs.
assert m.needs_prep(None, ['app-1.aabbccddee.js']) == ['app-1.aabbccddee.js'], 'a delete list alone still needs a prep'
assert m.needs_prep(None, None) == [], 'no list at all must answer empty, not raise'

# The other readers of the same list.
assert m.sample_named_files(None) is None, "a missing list stays missing rather than becoming every guard"
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 50000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - a landing with no files of its own survives');
