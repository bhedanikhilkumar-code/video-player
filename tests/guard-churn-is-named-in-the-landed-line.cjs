// GUARD-BUDGET: 60 s
// Round 153xx (w13), from main's 03:52 decision: the LANDED line says what base churn cost this landing.
//
// Main has to decide whether churn or throughput is the ceiling, and the landing already knows the answer - how many times it
// re-applied onto a moved tip, whether that moved the round's own bytes, and whether the round's tests ran again - and it printed
// none of it. This guards the clause and the bound: the sentence must exist, must say all three things, and the LANDED line must
// carry it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const probe = `
import importlib.util, json, sys
spec = importlib.util.spec_from_file_location('land_under_test', 'scripts/land.py')
mod = importlib.util.module_from_spec(spec)
sys.modules['land_under_test'] = mod
try:
    spec.loader.exec_module(mod)
except SystemExit:
    pass
except Exception as e:
    print(json.dumps({'error': '%s: %s' % (type(e).__name__, e)}))
    raise SystemExit(0)
note = getattr(mod, 'churn_note', None)
churn = getattr(mod, '_CHURN', None)
if note is None or churn is None:
    print(json.dumps({'exists': False}))
    raise SystemExit(0)
first = note()
churn['cycles'] = 1
churn['bytes_moved'] = True
churn['retested'] = True
print(json.dumps({'exists': True, 'first': first, 'after': note()}))
`;

let out;
try {
  out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 45000 });
} catch (e) {
  assert.fail('the churn clause could not be read out of scripts/land.py: ' + String(e.stderr || e.message).slice(-1200));
}
const res = JSON.parse(String(out).trim().split('\n').pop());

assert.equal(res.exists, true,
  'scripts/land.py prints no churn on its LANDED line, so every landing that pays for a moved base reports nothing and the '
  + 'churn-versus-throughput question cannot be answered from the record: ' + JSON.stringify(res).slice(0, 600));
assert.match(res.first, /re-apply cycles: 0/,
  'a landing that never re-applied must say zero, not nothing: ' + res.first);
assert.match(res.first, /round bytes moved: no/,
  'and it must say whether the round bytes moved, which is what decides whether the tests run again: ' + res.first);
assert.match(res.first, /re-test ran: no/,
  'and whether the round tests ran again: ' + res.first);
assert.match(res.after, /re-apply cycles: 1/,
  'a cycle must be counted: ' + res.after);
assert.match(res.after, /round bytes moved: yes/,
  'and the bytes reported: ' + res.after);
assert.match(res.after, /re-test ran: yes/,
  'and the re-test reported: ' + res.after);
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
const landed = src.split('\n').filter((l) => l.includes("'LANDED commit=%s merge=%s version=%s"));
assert.ok(landed.length > 0, 'scripts/land.py still prints LANDED somewhere');
assert.ok(landed.some((l) => /churn_note\(\)/.test(l + src.slice(src.indexOf(l), src.indexOf(l) + 400))),
  'the LANDED line itself must carry the clause, not only the function that builds it: ' + landed.join(' | ').slice(0, 600));
assert.match(src, /base churn: %d re-apply cycles, giving up/,
  'and the re-apply cycle must be bounded, so a livelock names itself instead of spending the call');

console.log('ok - the LANDED line names the re-apply cycles, whether the round bytes moved and whether the tests ran again, and '
  + 'the cycle is bounded');
