// Round 12581 (worker 4), from main and w13's count of 66: the box carries orphan chrome whose parent is 1, and every lane's
// timing is read through them. The cleanup kills exactly those and nothing else.
//
// Round 13517 (w4): the function this drives now tells a live orphan from one that is already a zombie, because a zombie
// cannot be killed and counting it as a kill is what made the line read "killed 319" over a table of 319 corpses. The rule is
// unchanged - a chrome with a live parent is another lane mid-run and is never touched - and there is one more case now.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const script = path.join(root, 'scripts', 'clean-orphan-chrome.py');

const probe = `
import importlib.util, json
spec = importlib.util.spec_from_file_location('clean', ${JSON.stringify(script)})
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
procs = [(100, 1, 'chrome', False), (101, 1, 'chrome-headless-shell', False), (102, 55, 'chrome', False),
         (103, 1, 'python3', False), (55, 1, 'node', False), (110, 1, 'chrome', True)]
live, dead = m.orphans(procs)
print(json.dumps({'live': sorted(live), 'dead': sorted(dead)}))
`;
const out = execFileSync('python3', ['-c', probe], { encoding: 'utf8' });
const { live, dead } = JSON.parse(out.trim().split('\n').pop());
assert.deepEqual(live, [100, 101], 'the two parent-1 chromes are live orphans, and nothing else is: ' + JSON.stringify(live));
assert.deepEqual(dead, [110], 'a chrome that is already a zombie is kept apart, because no signal can remove it: ' + JSON.stringify(dead));

const run = execFileSync('python3', [script, '--dry-run'], { encoding: 'utf8' });
assert.match(run, /orphan chrome: would kill \d+ live target\(s\); \d+ live and \d+ zombie on the box now/,
  'and it reports what it would do and what is there: ' + run);
console.log('PASS an orphan chrome is an orphan and a chrome with a live parent is left alone');
