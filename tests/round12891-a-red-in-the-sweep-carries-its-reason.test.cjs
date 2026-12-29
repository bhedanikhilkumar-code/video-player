// GUARD-BUDGET: 15 s - one python driver that imports the sweep and calls one function, no network.
//
// Round 12891 (w4): a red in the sweep carries its reason, or says it had none.
//
// Measured on the quiet box at 05:14: seventeen of twenty-one reds came back with an empty cause. The sweep's search knew
// module-loader and thrown-Error shapes, and a node assertion failure prints "AssertionError [ERR_ASSERTION]: ...", which is
// none of them - so the field that exists to explain a red was blank for exactly the guards whose reason is a failed
// assertion. A red with no reason teaches everyone to skim the list.
//
// The cases that must hold: an assertion failure names the assertion; a guard that printed only the runtime banner does not
// name the banner; a guard that printed nothing says so; and a green guard has no cause at all. The loader shapes that
// already worked keep working, and the most specific line still wins over a later one.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const SWEEP = process.env.VP_SWEEP_PY || path.join(ROOT, 'scripts', 'sweep-guards.py');

const DRIVER = `
import importlib.util, json

SWEEP = ${JSON.stringify(SWEEP)}
spec = importlib.util.spec_from_file_location('sweep_guards', SWEEP)
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
out = {}
out['has_function'] = hasattr(m, 'cause_of')

if out['has_function']:
    # the failure the sweep reported as empty: a node assertion, with the runtime banner under it
    out['assertion'] = m.cause_of(1, 'AssertionError [ERR_ASSERTION]: the lane took the lock and never gave it back\\n'
                                     '    at Object.<anonymous> (/tmp/t.cjs:12:5)\\nNode.js v22.23.5\\n')
    # a guard that printed nothing at all
    out['silent'] = m.cause_of(1, '')
    out['silent_blank'] = m.cause_of(1, '   \\n\\n  \\n')
    # a guard that died in the module loader, printed only the banner: not the banner
    out['banner_only'] = m.cause_of(1, 'Node.js v22.23.5\\n')
    # the shapes that already worked must keep working, and the most specific line still wins
    out['loader'] = m.cause_of(1, "Error: Cannot find module 'left-pad'\\ncode: 'MODULE_NOT_FOUND',\\n")
    out['reference'] = m.cause_of(1, 'ReferenceError: customName480 is not defined\\n    at x (/tmp/a.js:1:1)\\n')
    # a green guard has no cause, whatever it printed
    out['green'] = m.cause_of(0, 'PASS everything is fine\\n')
    out['green_silent'] = m.cause_of(0, '')

print('RESULT ' + json.dumps(out))
`;
const run = spawnSync('python3', ['-c', DRIVER], {
  cwd: ROOT, encoding: 'utf8', timeout: 60000,
  env: Object.assign({}, process.env, { PYTHONDONTWRITEBYTECODE: '1' }),
});
const said = String(run.stdout || '') + String(run.stderr || '');
const line = said.split('\n').filter((l) => l.startsWith('RESULT ')).pop();
assert.ok(line, 'the driver should answer: ' + said.slice(-700));
const r = JSON.parse(line.slice('RESULT '.length));

assert.equal(r.has_function, true, 'cause_of exists, so the reason is one function a guard can drive');
assert.match(r.assertion, /AssertionError/, 'an assertion failure names the assertion: ' + r.assertion);
assert.doesNotMatch(r.assertion, /Node\.js v/, 'and not the runtime banner under it: ' + r.assertion);
assert.equal(r.silent, 'failed with no output', 'a guard that printed nothing says so: ' + r.silent);
assert.equal(r.silent_blank, 'failed with no output', 'whitespace is not output: ' + r.silent_blank);
assert.doesNotMatch(r.banner_only, /Node\.js v/, 'a guard that printed only the banner is not explained by it: ' + r.banner_only);
assert.match(r.loader, /Cannot find module/, 'the loader shapes still work: ' + r.loader);
assert.match(r.reference, /customName480/, 'a ReferenceError still names the name: ' + r.reference);
assert.equal(r.green, '', 'a green guard has no cause: ' + JSON.stringify(r.green));
assert.equal(r.green_silent, '', 'a green guard that printed nothing has no cause either: ' + JSON.stringify(r.green_silent));

console.log('round 12891: a red in the sweep carries its reason, or says it had none');
