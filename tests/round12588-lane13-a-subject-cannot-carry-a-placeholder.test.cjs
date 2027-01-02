// Round 12588 (lane 13): a landing refuses a subject or a body that still carries a placeholder.
//
// Two commits of this lane reached main with the literal "$N" where the round number belonged - 7cafb6a0 (19 Dec 00:31) and
// 8449e9c9 (18 Dec 20:08). A prepared file can be fixed before the commit; a subject cannot, because the merge keeps it for
// good and history is never rewritten. So land.py refuses the words themselves, and this measures that refusal directly on
// the tree's copy of land.py: no network, no lock, nothing committed.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const LAND = path.join(ROOT, 'scripts', 'land.py');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'land12588-'));

const PY = `
import contextlib, importlib.util, io, json, os, sys
root, tmp = sys.argv[1], sys.argv[2]
spec = importlib.util.spec_from_file_location('land_mod', os.path.join(root, 'scripts', 'land.py'))
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)
cases = {
    'clean': 'Round 12588: refuse a placeholder in the words\\n\\nThe body names the two commits that reached main with one.\\n',
    'subject': 'Round $N (lane 13): a filter dead end names what is in the way\\n\\nA body with nothing wrong in it.\\n',
    'body': 'Round 12588: refuse a placeholder in the words\\n\\nPrepared from the ROUNDNUM template, as the old prep did.\\n',
    'todo_body': 'Round 12588: refuse a placeholder in the words\\n\\nA TODO list is ordinary prose in a body.\\n',
}
out = {}
for name, text in cases.items():
    p = os.path.join(tmp, name + '.txt')
    open(p, 'w', encoding='utf8').write(text)
    buf = io.StringIO()
    try:
        with contextlib.redirect_stdout(buf):
            mod.check_placeholders_in_words([p])
        out[name] = {'refused': False, 'code': 0, 'said': buf.getvalue()}
    except SystemExit as e:
        out[name] = {'refused': True, 'code': e.code, 'said': buf.getvalue()}
print(json.dumps(out))
`;

let failed = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); } };

const run = spawnSync('python3', ['-c', PY, ROOT, tmp], { encoding: 'utf8' });
let results = {};
check('the guard can be read out of the tree and runs on plain words', () => {
  assert.equal(run.status, 0, 'reading the guard out of land.py failed: ' + (run.stderr || '').slice(-500));
  results = JSON.parse(run.stdout.trim().split('\n').pop());
});

check('a clean subject and body are let through, so the refusals below are the placeholders and nothing else', () => {
  assert.equal(results.clean.refused, false, 'a clean message was refused');
  assert.equal(results.todo_body.refused, false, 'a body that merely says TODO in a sentence was refused');
});

check('a subject carrying $N is refused', () => {
  assert.equal(results.subject.refused, true, 'the landing went ahead with a placeholder in its subject');
  assert.equal(results.subject.code, 2, 'and it stops with the refusal code, not a crash: ' + results.subject.code);
});

check('the refusal names the rule that matched, so a lane can tell a narrow pattern from a wrong one', () => {
  assert.match(results.subject.said, /caught by the rule/, 'the refusal does not say which rule caught it: ' + results.subject.said);
  assert.match(results.subject.said, /caught by the rule '[^']*\$N/, 'and the rule it names is the one that matched: ' + results.subject.said);
  assert.match(results.body.said, /ROUNDNUM/, 'the body refusal names its own rule too: ' + results.body.said);
});

check('a body carrying ROUNDNUM is refused', () => {
  assert.equal(results.body.refused, true, 'the landing went ahead with a placeholder in its body');
  assert.equal(results.body.code, 2, 'and it stops with the refusal code, not a crash: ' + results.body.code);
});

check('the refusal runs before the preflight, so a placeholder cannot reach a commit through a later path', () => {
  const src = fs.readFileSync(LAND, 'utf8');
  const call = src.indexOf('check_placeholders_in_words(([r[');
  /* Round 13567 (lane 13): the pin was the literal "    preflight(root, args.base, args.patch," - and the third argument is
     patches_for_check(args) now that a landing can carry a stack of rounds, so the call moved out from under the pin and this
     assertion reported "the preflight call was not found" rather than a wrong order. What the check is about is the order of
     two things, not the shape of one call, so it finds the first preflight call the landing makes whatever it passes. */
  const pre = src.search(/\n    preflight\(root, args\.base,/);
  assert.ok(call > 0, 'the guard is not called from the landing at all');
  assert.ok(pre > 0, 'the preflight call was not found, so this ordering proves nothing');
  assert.ok(call < pre, 'the guard is called after the preflight, so a placeholder could pass a check-only run');
});

if (failed) process.exitCode = 1;
else console.log('PASS a subject or a body that still carries a placeholder is refused before anything is committed');
