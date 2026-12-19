// Round 12581 (worker 4), from main and w13's count of 66: the box carries orphan chrome whose parent is 1, and every lane's
// timing is read through them. The cleanup kills exactly those and nothing else.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const script = path.join(root, 'scripts', 'clean-orphan-chrome.py');

const probe = `
import importlib.util, json
spec = importlib.util.spec_from_file_location('clean', ${JSON.stringify(script)})
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
procs = [(100, 1, 'chrome'), (101, 1, 'chrome-headless-shell'), (102, 55, 'chrome'), (103, 1, 'python3'), (55, 1, 'node')]
print(json.dumps({'orphans': sorted(m.orphans(procs))}))
`;
const out = execFileSync('python3', ['-c', probe], { encoding: 'utf8' });
const { orphans } = JSON.parse(out.trim().split('\n').pop());
assert.deepEqual(orphans, [100, 101], 'the two parent-1 chromes are orphans, and nothing else is: ' + JSON.stringify(orphans));

const run = execFileSync('python3', [script, '--dry-run'], { encoding: 'utf8' });
assert.match(run, /orphan chrome: would kill \d+, remaining \d+/, 'and it reports numbers when run: ' + run);
console.log('PASS an orphan chrome is an orphan and a chrome with a live parent is left alone');
