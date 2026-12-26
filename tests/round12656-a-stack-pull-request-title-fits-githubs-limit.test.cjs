// GUARD-BUDGET: 30 s
//
// Round NUMBER (w21), tooling: a landing builds a pull request title GitHub will accept.
//
// The title was read straight out of args.title_file, and a lane's title file is usually a copy of its message - subject
// and body. A two-round stack's title therefore ran past GitHub's 256-character limit and every create answered 422
// "title is too long (maximum is 256 characters)". The commits were pushed and there was no pull request to merge them,
// which is the worst shape a landing can fail in: work on a branch nobody is watching, and a lane that has to notice it.
//
// This holds the builder still: one subject per round for a stack, joined, and cut at a word boundary when the join will
// not fit - while still naming the first round it lands. Red before: land.py has no pr_title_for.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'prtitle-'));
const LONG_A = 'Round 99311 (w21): a stack whose first round carries a long subject about the clean-tree check and the paths '
  + 'git ignores, written the way a lane writes one when it has to name the defect and the rule and the measurement in it';
const LONG_B = 'Round 99312 (w21): the second round writes that rule where a lane reads it and adds a guard that keeps the '
  + 'note and the code saying one thing, which makes the second subject just as long as the first and the pair past the limit';
const ta = path.join(dir, 't-a.txt');
const tb = path.join(dir, 't-b.txt');
fs.writeFileSync(ta, LONG_A + '\n\nand a body, because a lane copies its message into its title file\n');
fs.writeFileSync(tb, LONG_B + '\n\nand a body here too\n');
const PY = `
import importlib.util, json
spec = importlib.util.spec_from_file_location('land', 'scripts/land.py')
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
rounds = [{'title_file': ${JSON.stringify(ta)}}, {'title_file': ${JSON.stringify(tb)}}]
print(json.dumps({
  'stack': m.pr_title_for(open(${JSON.stringify(ta)}).read(), rounds),
  'single': m.pr_title_for('Round 99313 (w21): a short subject\\n\\nbody', []),
  'whole': open(${JSON.stringify(ta)}).read().strip(),
  'combined': len(${JSON.stringify(LONG_A)} + ' / ' + ${JSON.stringify(LONG_B)}),
}))
`;
const out = execFileSync('python3', ['-B', '-c', PY], { cwd: root, encoding: 'utf8' }).trim().split('\n').pop();
const r = JSON.parse(out);

let bad = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { bad++; console.log('FAIL ' + name + ' :: ' + e.message); } };

check('the probe is only a probe if the combined subjects would have been refused', () => {
  assert.ok(r.combined > 256, 'the two subjects together are ' + r.combined + ' characters, which GitHub would have accepted');
  assert.ok(r.whole.length > 256, 'the title file is ' + r.whole.length + ' characters, which GitHub would have accepted');
});

check('a stack\'s pull request title fits GitHub\'s 256-character limit', () => {
  assert.ok(r.stack.length <= 256, 'the title is ' + r.stack.length + ' characters: ' + r.stack);
});

check('it still names the round it lands, from the first character', () => {
  assert.ok(r.stack.indexOf('Round 99311') === 0, 'the title does not open on the first round: ' + r.stack);
});

check('it is cut at a word boundary rather than mid-word', () => {
  assert.match(r.stack, /\.\.\.$/, 'a cut title should say it was cut: ' + r.stack.slice(-40));
  assert.doesNotMatch(r.stack, /\s\.\.\.$/, 'the cut left a trailing space before the mark: ' + r.stack.slice(-40));
});

check('a single round keeps its subject as the title, body and all stripped', () => {
  assert.equal(r.single, 'Round 99313 (w21): a short subject', JSON.stringify(r.single));
});

if (bad) { console.log(bad + ' check(s) failed'); process.exit(1); }
console.log('all checks passed');
