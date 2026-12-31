// GUARD-BUDGET: 30 s
// Round 16872 (w4): the file a gate report is written to is not part of the tree the gate approved.
//
// w24's split landing: --gate-only wrote its report, and --from-gate on the SAME base refused with "the gate passed a tree
// against a893cc76 and this call names ... 58ba9c51". The report and the .phases file beside it are written into the tree when a
// lane names a path inside it, and tree_hash counts every untracked file - so the gate hashed a tree without the report and the
// finish hashed the same tree with it. The split path could never work for a lane that keeps its report in the repo.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..');
const driver = `
import importlib.util, json, os, subprocess, sys, tempfile
sys.path.insert(0, ${JSON.stringify(path.join(ROOT, 'scripts'))})
import land

d = tempfile.mkdtemp(prefix='gatehash-')
def git(*a):
    return subprocess.run(['git'] + list(a), cwd=d, capture_output=True, text=True)
git('init', '-q', '.')
git('config', 'user.email', 'g@e.invalid')
git('config', 'user.name', 'g')
open(os.path.join(d, 'round-file.js'), 'w').write('window.PROBE = 1;\\n')
git('add', '-A')
git('commit', '-qm', 'base')

before = land.tree_hash(d)
# the round's own bytes change the hash - that is the whole point of it
open(os.path.join(d, 'round-file.js'), 'w').write('window.PROBE = 2;\\n')
changed = land.tree_hash(d)
# and the report the landing writes for itself does not
land.remember_report_paths(d, os.path.join(d, 'gate-report.json'))
open(os.path.join(d, 'gate-report.json'), 'w').write('{"base": "x"}')
open(os.path.join(d, 'gate-report.json.phases'), 'w').write('gate\\n')
after = land.tree_hash(d)
# a file the round did not name still does
open(os.path.join(d, 'someone-else.js'), 'w').write('x\\n')
stray = land.tree_hash(d)
print('RESULT ' + json.dumps({'changed': before != changed, 'same_with_report': changed == after,
                              'stray_counts': after != stray}))
`;
const out = execFileSync('python3', ['-c', driver], { encoding: 'utf8' });
const m = out.match(/RESULT (\{.*\})/);
assert.ok(m, 'the probe should report what the hash covers: ' + out.slice(-400));
const v = JSON.parse(m[1]);
assert.ok(v.changed, 'the round\'s own bytes must change the hash - that is what the split landing rests on');
assert.ok(v.same_with_report,
  'and the gate report and its .phases file must NOT: the gate hashed the tree before it wrote them, so a finish that hashed '
  + 'them too would refuse its own report - which is w24\'s "tree a893cc76 ... this tree 58ba9c51"');
assert.ok(v.stray_counts, 'while a file the round never named still counts, so the hash still measures the tree');
console.log('ok - the gate report is not part of the tree the gate approved');
