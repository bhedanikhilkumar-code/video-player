// GUARD-BUDGET: 30 s
// Round 155xx (w13), from main and w24's six pull requests: an unsettled mergeable state closed the pull request instead of waiting.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

assert.ok(!src.includes("if verdict == 'ask_again':\n            time.sleep(4)"),
  'two reads four seconds apart is what fell through to closing the pull request');
assert.ok(src.includes('for _pause in merge_unknown_state_delays(root):'), 'the state must be polled with a growing pause');
assert.ok(src.includes('if verdict == \'ask_again\' and not merge_unknown_state_closes(root):'),
  'and a pull request whose state is still unsettled must be left open');

const probe = `
import importlib.util, os
spec = importlib.util.spec_from_file_location('mus', os.path.join('tests', 'fixtures', 'merge-unknown-state.py'))
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
assert m.poll_delays() == [1, 2, 3, 5], 'the pauses are 1, 2, 3 and 5 seconds: %r' % (m.poll_delays(),)
assert sum(m.poll_delays()) >= 10, 'about eleven seconds in total'
assert m.closes_on_unknown() is False, 'an unsettled pull request is not conflicted and may not be closed'
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 40000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - an unsettled merge is waited for, not closed');
