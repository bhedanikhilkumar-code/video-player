// Round W13MNUM (w13): the landing lock is the fleet's ceiling, not the lanes' work. A landing held it from the prep to the
// merge - 95 to 120 s measured, w8's three attempts died waiting for it, w3 counted about fifty polls without a free one -
// while the prep, the round's tests and the gate touch nothing another lane holds. The split is the default now: the gate
// runs outside the lock, and the lock is taken for the serial half alone, once the base the gate proved still matches the
// live tip.
//
// Two decisions are driven here, because they are the ones a wrong default would get wrong in the dark: whether a landing
// splits at all, and what it does when its base moved during its own gate. The second matters most - a one-call landing that
// stopped there would spend a prep, a test run and a gate to learn that main moved.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.join(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(root, 'scripts', 'land.py');

function drive(body, env) {
  const script = `
import importlib.util, json
spec = importlib.util.spec_from_file_location("land", ${JSON.stringify(LAND)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
${body}
`;
  const file = path.join(os.tmpdir(), 'split-' + process.pid + '-' + Math.random().toString(16).slice(2) + '.py');
  fs.writeFileSync(file, script);
  const out = execFileSync('python3', [file], {
    cwd: root, encoding: 'utf8', env: Object.assign({}, process.env, env || {}),
  });
  return JSON.parse(out.trim().split('\n').pop());
}

const A = 'a'.repeat(40), B = 'b'.repeat(40);

// 1. the split is the default, and VP_FAST_MERGE=0 is the kill switch back to the one-piece landing
const on = drive('print(json.dumps({"fast": m.FAST_MERGE}))', { VP_FAST_MERGE: '' });
assert.equal(on.fast, true, 'the split is on with no flag set (' + JSON.stringify(on) + ')');
const off = drive('print(json.dumps({"fast": m.FAST_MERGE}))', { VP_FAST_MERGE: '0' });
assert.equal(off.fast, false, 'VP_FAST_MERGE=0 turns it off (' + JSON.stringify(off) + ')');

// 2. which landings split, and on which base - driven through the real decision, not a copy of it
const plans = drive(`
import types
def ns(**kw):
    d = {'prep': 'python3 prep.py', 'no_prep': False, 'from_gate': False, 'gate_only': False, 'check_only': False}
    d.update(kw)
    return types.SimpleNamespace(**d)
print(json.dumps({
  "one_call": m.split_plan(ns(), True, "${A}", None),
  "no_gate": m.split_plan(ns(), False, "${A}", None),
  "no_prep": m.split_plan(ns(prep=None), True, "${A}", None),
  "gate_only": m.split_plan(ns(gate_only=True), True, "${A}", None),
  "check_only": m.split_plan(ns(check_only=True), True, "${A}", None),
  "from_gate": m.split_plan(ns(from_gate=True), True, "${B}", "${B}"),
}))
`);
assert.equal(plans.one_call.split, true, 'a landing whose own gate ran splits (' + JSON.stringify(plans.one_call) + ')');
assert.equal(plans.one_call.base, A, 'and compares the base the gate used (' + JSON.stringify(plans.one_call) + ')');
assert.equal(plans.no_gate.split, false, 'no gate in this call, no proved base, no split (' + JSON.stringify(plans.no_gate) + ')');
assert.equal(plans.no_prep.split, false, 'a round that cannot re-apply itself does not split (' + JSON.stringify(plans.no_prep) + ')');
assert.equal(plans.gate_only.split, false, 'a gate-only call never takes the lock for a merge (' + JSON.stringify(plans.gate_only) + ')');
assert.equal(plans.check_only.split, false, 'a check-only call never takes the lock for a merge (' + JSON.stringify(plans.check_only) + ')');
assert.equal(plans.from_gate.split, true, 'a --from-gate call still splits on its report (' + JSON.stringify(plans.from_gate) + ')');
assert.equal(plans.from_gate.base, B, 'and compares the report\'s base (' + JSON.stringify(plans.from_gate) + ')');

// 3. what a split landing does when the base moved - and the two-call landing keeps the answer it had
const actions = drive(`
print(json.dumps({
  "match_one": m.split_action("merge", False),
  "during_one": m.split_action("behind-during-gate", False),
  "at_prep_one": m.split_action("behind-at-prep", False),
  "no_base_one": m.split_action("cannot-compare", False),
  "during_two": m.split_action("behind-during-gate", True),
  "at_prep_two": m.split_action("behind-at-prep", True),
  "match_two": m.split_action("merge", True),
}))
`);
assert.equal(actions.match_one, 'merge', 'a base still on the tip takes the lock for the serial half (' + JSON.stringify(actions) + ')');
assert.equal(actions.match_two, 'merge', 'the same for a --from-gate landing (' + JSON.stringify(actions) + ')');
assert.equal(actions.during_one, 'fallback', 'a base that moved during this call\'s own gate falls back to the one-piece landing, not a stop (' + JSON.stringify(actions) + ')');
assert.equal(actions.at_prep_one, 'fallback', 'a stale prep falls back too (' + JSON.stringify(actions) + ')');
assert.equal(actions.no_base_one, 'fallback', 'a comparison that cannot be made never guesses (' + JSON.stringify(actions) + ')');
assert.equal(actions.during_two, 'stop', 'a --from-gate call still reports a moved base to its caller (' + JSON.stringify(actions) + ')');
assert.equal(actions.at_prep_two, 'stop', 'and so does a stale prep (' + JSON.stringify(actions) + ')');

// 4. and the landing actually asks: the decision is not a function nobody calls
const source = fs.readFileSync(LAND, 'utf8');
assert.match(source, /_plan = split_plan\(args, bool\(gate\)/, 'the landing decides the split from the gate it just ran');
assert.match(source, /if _action == 'merge':/, 'the late lock is taken on that decision');
assert.match(source, /elif _action == 'stop':/, 'and the stop is kept for the two-call landing alone');

console.log('ok: the split is the default, the gate runs outside the lock, and a moved base falls back instead of stopping');
