const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
assert.ok(src.includes('so this landing does NOT ask for the merge'), 'a False verdict is not merged on');
assert.ok(src.includes("if now.get('mergeable') is True:"), 'the wait ends only on a True verdict');
const probe = String.raw`
import sys, io, urllib.error
sys.path.insert(0, 'scripts')
import land

reads = [{'mergeable': False, 'mergeable_state': 'dirty', 'head': {'sha': 'h1'}},
         {'mergeable': False, 'mergeable_state': 'dirty', 'head': {'sha': 'h1'}},
         {'mergeable': True, 'mergeable_state': 'clean', 'head': {'sha': 'h1'}}]
slept = []
land.api = lambda method, path, body=None, tok=None, quiet=False: reads.pop(0)
got = land.wait_for_mergeable('tok', 1, {'mergeable': False, 'mergeable_state': 'dirty'},
                              sleep=lambda s: slept.append(s), pauses=(1, 2, 3, 5), limit=15)
assert got.get('mergeable') is True, ('a False verdict is waited on until it is True', got)
assert len(slept) >= 2, ('it slept while the verdict was False', slept)

reads[:] = [{'mergeable': False, 'mergeable_state': 'dirty', 'head': {'sha': 'h1'}}] * 6
slept[:] = []
got = land.wait_for_mergeable('tok', 1, {'mergeable': False, 'mergeable_state': 'dirty'},
                              sleep=lambda s: slept.append(s), pauses=(1, 2, 3, 5), limit=6)
assert got.get('mergeable') is False, ('a False that stays False is returned as False', got)
assert slept, ('and it waited before giving up', slept)
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 60000 });
assert.match(out, /ok/, out);
console.log('ok - a mergeable=False verdict is waited on and never merged');
