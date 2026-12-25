// GUARD-BUDGET: 15 s - one python driver, and it finishes in about 1 s.
//
// Round 12816 (w4): a stack's pull request title names every round, and fits the 256 characters GitHub accepts.
//
// Round 12708 fixed two faults in this and landed without a guard: the title was the whole title file, which for a stack is
// the first round's subject plus its body, so every create answered 422 "title is too long" - and the commits were already
// pushed, which left work on a branch nobody was watching. The old behaviour is computed in the driver and asserted to
// differ, so this guard fails if the fix is reverted rather than only if the output changes shape.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(ROOT, 'scripts', 'land.py');

const DRIVER = `
import importlib.util, json, os, tempfile
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(LAND)})
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)
work = tempfile.mkdtemp()
def write(name, text):
    p = os.path.join(work, name)
    with open(p, 'w') as fh:
        fh.write(text)
    return p

t1 = write('a.txt', 'Round 13011 (w4): the first round of a stack\\n\\nand a body line that is not a title')
t2 = write('b.txt', 'Round 13012 (w4): the second round of a stack')
out = {}
out['stack'] = land.pr_title_for(open(t1).read(), [{'title_file': t1}, {'title_file': t2}])
out['old_stack'] = land.fit_pr_title(open(t1).read())
out['single'] = land.pr_title_for('Round 13011 (w4): one round alone')
long_text = 'Round 13013 (w4): ' + ' '.join(['a wordy subject'] * 30)
out['long'] = land.pr_title_for(long_text)
out['long_len'] = len(out['long'])
print('RESULT ' + json.dumps(out))
`;
const run = spawnSync('python3', ['-c', DRIVER], {
  cwd: ROOT, encoding: 'utf8', timeout: 60000,
  env: Object.assign({}, process.env, { PYTHONDONTWRITEBYTECODE: '1' }),
});
const said = String(run.stdout || '') + String(run.stderr || '');
const line = said.split('\n').filter((l) => l.startsWith('RESULT ')).pop();
assert.ok(line, 'the driver should answer: ' + said.slice(-600));
const r = JSON.parse(line.slice('RESULT '.length));

assert.equal(r.stack, 'Round 13011 (w4): the first round of a stack / Round 13012 (w4): the second round of a stack',
  'a stack names every round, and none of the body: ' + r.stack);
assert.notEqual(r.stack, r.old_stack, 'the old title - the first round alone - must not be what a stack sends');
assert.equal(r.single, 'Round 13011 (w4): one round alone', 'a single round keeps its own subject: ' + r.single);
assert.ok(r.long_len <= 256, 'a title must fit GitHub 256 characters, and this one is ' + r.long_len);
assert.ok(r.long.endsWith('...'), 'a cut title says it was cut: ' + r.long);
assert.ok(!/\\s\\.\\.\\.$/.test(r.long), 'and it is not cut mid-space: ' + r.long);
assert.ok(r.long.startsWith('Round 13013'), 'a cut title still names its round: ' + r.long.slice(0, 40));

console.log('round 12816: a stack names every round in its title, and the title fits what GitHub accepts');
