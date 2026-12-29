// Round 11227 (worker 4, from w12's stack attempt). land.py writes the round's ledger line before the gate, and a stack's
// clean check ran after that write - so a stack could never add its first round's line, and w12 landed three singles
// instead of saving two gates. The two paths that check refuses are the desk's own output, not a lane's leftovers:
// rounds/NUMBERS.md, and the bytecode cache python writes when the desk imports itself. Round 11216 already took both out of
// the gated hash for the same reason; this takes them out of the cleanliness check.
//
// The function is driven directly rather than through a whole stack, because the question is what it answers for a given
// `git status --porcelain` and a stack takes a repository, a remote and a lock to reach the same line. The cases below are
// the two shapes that matter: the desk's own line, which must not refuse, and anything else, which must.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');

const py = (body) => {
  const script = `
import sys, json, importlib.util
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
${body}
`;
  const file = path.join(os.tmpdir(), 'dirt-' + process.pid + '-' + script.length + '.py');
  fs.writeFileSync(file, script);
  try {
    const out = execFileSync('python3', [file], { cwd: root, encoding: 'utf8',
      env: Object.assign({}, process.env, { VP_LAND_REEXEC: '1' }) }).trim().split('\n');
    return JSON.parse(out.filter((l) => l.trim().startsWith('{')).pop());
  } catch (e) {
    throw new Error('python failed: ' + ((e.stderr || '') + (e.stdout || '') + e.message).slice(0, 500));
  }
};

const answers = py(`
status = ' M rounds/NUMBERS.md\\n?? scripts/__pycache__/\\n M scripts/land.py\\n?? probe.cjs\\n'
only_own = ' M rounds/NUMBERS.md\\n?? scripts/__pycache__/land.cpython-312.pyc\\n'
clean = ''
print(json.dumps({
    'mixed': m.stack_dirt(status),
    'own': m.stack_dirt(only_own),
    'clean': m.stack_dirt(clean),
    'none': m.stack_dirt(None),
}))
`);

assert.deepEqual(answers.own, [],
  'the ledger line the desk wrote and its bytecode cache do not make a stack tree dirty: ' + JSON.stringify(answers.own));
assert.deepEqual(answers.clean, [], 'a clean tree is clean: ' + JSON.stringify(answers.clean));
assert.deepEqual(answers.none, [], 'and no output at all is clean: ' + JSON.stringify(answers.none));
assert.deepEqual(answers.mixed, [' M scripts/land.py', '?? probe.cjs'],
  'every other change still refuses the stack, including an untracked file: ' + JSON.stringify(answers.mixed));

// The wiring: the check the stack path runs has to go through this function, or the ledger line still refuses the stack.
// This asserts the behaviour at the point of use rather than the text of the message: the status lines are read through
// stack_dirt, so a tree whose only change is the ledger row cannot reach the stop.
const source = fs.readFileSync(path.join(root, 'scripts/land.py'), 'utf8');
assert.ok(/dirty = .*stack_dirt\(subprocess\.run\(\['git', 'status', '--porcelain'\]/.test(source.replace(/\n\s*/g, ' ')),
  'the stack clean check reads git status through stack_dirt');


// The second half of w11's report, in the same guard because it is the same file and the same shape: a stack's rounds each
// carry a patch module, and a round's module is usually produced by that round's own prep. Demanding them before the first
// prep runs refuses every stack whose later rounds are new - so the decision lives in one function that answers for both.
const modules = py(`
import os
missing = '/tmp/definitely-not-a-patch-module-11227.py'
if os.path.exists(missing):
    os.remove(missing)
print(json.dumps({
    'stack': m.module_missing_early('.', [missing], True),
    'single': m.module_missing_early('.', [missing], False),
    'single_present': m.module_missing_early('.', ['scripts/land.py'], False),
    'stack_present': m.module_missing_early('.', ['scripts/land.py'], True),
}))
`);
assert.deepEqual(modules.stack, [],
  'a stack is not refused for a module its own prep will write: ' + JSON.stringify(modules.stack));
assert.deepEqual(modules.single, ['/tmp/definitely-not-a-patch-module-11227.py'],
  'a single round still is, which is the check it has always had: ' + JSON.stringify(modules.single));
assert.deepEqual(modules.single_present, [], 'and a module that is there passes either way: ' + JSON.stringify(modules));
assert.deepEqual(modules.stack_present, [], 'a stack with its modules in place answers nothing missing too: ' + JSON.stringify(modules));

console.log('round11227: a stack can start from a tree whose only change is the ledger line the desk wrote');
