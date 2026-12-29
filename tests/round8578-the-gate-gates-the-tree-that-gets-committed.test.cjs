// Round 8578 (worker 4, from main through w2's diagnosis). The gate ran once, before the lock, on the tree prepared from an older
// base - and --reapply then rewrote the files that get committed inside the lock. So a round could pass the gate on a clean tree
// and have --reapply apply the real change afterwards, with nothing having gated the change. w2's milder version of the same race
// is older: the gate compared an older tree to a newer main and reported whole-file churn the lane had not authored.
//
// The gate is now a function of a tree, called wherever a tree is produced: on the prepared tree, and again inside the lock on
// whatever --prep or --reapply just produced, before the commit. This drives that function against a stand-in gate that reports
// the bytes it saw, so the claim is behavioural - the gate sees the re-applied tree - and not a reading of the source.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gate8578-'));
fs.mkdirSync(path.join(tmp, 'scripts'));
// A stand-in gate: it prints the hash of the tree it was handed, and exits with whatever its exit file says.
fs.writeFileSync(path.join(tmp, 'scripts', 'prepush-check.sh'),
  'echo "prepush-check: OK saw $(sha256sum index.html | cut -d" " -f1)"\n' +
  'exit $(cat gate-exit 2>/dev/null || echo 0)\n');
fs.writeFileSync(path.join(tmp, 'gate-exit'), '0\n');

const sha = (body) => crypto.createHash('sha256').update(body).digest('hex');
const driver = (file) => `
import sys, json, io, contextlib
sys.path.insert(0, "scripts")
import land
buf = io.StringIO()
out = {}
try:
    with contextlib.redirect_stdout(buf):
        gate_out, secs = land.gate_tree(${JSON.stringify(tmp)}, "b4ba1faa2702d23c1b0a25fc469875d407e3394b", [], [], dict(__import__("os").environ), ${JSON.stringify('the re-applied tree')})
    out["gate_stdout"] = gate_out
    out["verdict"] = "passed"
except SystemExit as e:
    out["verdict"] = "stopped %s" % e.code
out["said"] = buf.getvalue()
print(json.dumps(out))
`;

// The prepared tree: the bytes the first gate would have seen.
fs.writeFileSync(path.join(tmp, 'index.html'), '<p>the tree before --reapply</p>\n');
const first = JSON.parse(execFileSync('python3', ['-c', driver('first')], { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());
assert.equal(first.verdict, 'passed', 'the gate passes a clean tree: ' + JSON.stringify(first.verdict));
assert.match(first.said, /land: gating the tree at .* \(the re-applied tree\) against b4ba1faa/,
  'and says which tree met which base, in one line: ' + JSON.stringify(first.said));
assert.match(first.gate_stdout, new RegExp('saw ' + sha('<p>the tree before --reapply</p>\n')), 'the gate saw the prepared bytes');

// Now the tree --reapply produces, and the same gate called again: this is the call the lock now makes before committing.
const after = '<p>the tree after --reapply, which is what gets committed</p>\n';
fs.writeFileSync(path.join(tmp, 'index.html'), after);
const second = JSON.parse(execFileSync('python3', ['-c', driver('second')], { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());
assert.equal(second.verdict, 'passed', 'the re-applied tree is gated too: ' + JSON.stringify(second.verdict));
assert.match(second.gate_stdout, new RegExp('saw ' + sha(after)), 'and the gate saw the re-applied bytes, not the ones it saw before: ' + JSON.stringify(second.gate_stdout));
assert.doesNotMatch(second.gate_stdout, new RegExp('saw ' + sha('<p>the tree before --reapply</p>\n')), 'and not the earlier bytes');

// Round 13340 (w17), from main: a gate proves a TREE, and a report that does not name the base it proved is reusable
// after main has moved underneath it - which is what cost a window tonight, when a green gate met a base two commits old.
// Both gate calls must say which tree met which base, so the base travels with the evidence.
assert.match(second.said, /land: gating the tree at .* \(the re-applied tree\) against b4ba1faa/,
  'the re-applied gate names the base it proved, so a report built from it cannot be reused against a moved base: '
  + JSON.stringify(second.said));

// A gate that refuses the re-applied tree stops the landing before the commit.
fs.writeFileSync(path.join(tmp, 'gate-exit'), '1\n');
const refused = JSON.parse(execFileSync('python3', ['-c', driver('third')], { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());
assert.equal(refused.verdict, 'stopped 3', 'a refusal on the re-applied tree stops the landing: ' + JSON.stringify(refused.verdict));
assert.match(refused.said, /the gate refused the re-applied tree \(exit 1\), so nothing was committed/,
  'naming the tree it refused: ' + JSON.stringify(refused.said));

// Ordering, and this one is a source-order check rather than a behaviour: the in-lock gate is called after --reapply has produced
// its tree, in both paths. Said plainly here so nobody reads it as more than it is.
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8').split('\n');
const lineOf = (needle) => src.findIndex((l) => l.includes(needle)) + 1;
// Round 13340 (w17): both lookups used to pin the whole call, including its argument names, and went red the moment
// land.py passed `gate_patches(args)` instead of `args.patch` - the ordering still held, the text it matched did not. The
// claim is "the re-applied tree is gated after --reapply produced it", so each side is found by the part that says what it
// is: the call that runs --reapply, and the gate call that names the re-applied tree. A change of argument names cannot
// move either, and a real reordering still fails here.
// Round 14670 (w22): a call gains arguments, and these two markers ended in the call's closing paren, so land.py growing
// `declare_version_fix=True` after the tree name moved them to zero and this check failed on text rather than on order.
// Each side is found by the part that names it; the ordering is what is asserted.
const reapplyCall = lineOf('= run_reapply(');
const reapplyGate = lineOf("env, 'the re-applied tree'");
const rePrepGate = lineOf("env, 'the re-prepped tree'");
assert.ok(reapplyCall > 0 && reapplyGate > reapplyCall, 'the re-applied tree is gated after --reapply produced it');
assert.ok(rePrepGate > 0, 'and a re-prepped tree is gated before it is committed');

fs.rmSync(tmp, { recursive: true, force: true });
console.log('round8578: the gate gates the tree that gets committed, on the prepared tree and again inside the lock'
  + ' (both gates name the base they proved - b4ba1faa here, the stand-in this guard drives them with, so a report'
  + ' that cannot say which tree it proved is a failure rather than a warning)');
