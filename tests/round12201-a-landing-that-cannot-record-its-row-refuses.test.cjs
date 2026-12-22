// Round __ROUND__ (w17): a landing that cannot record its ledger row must refuse, and say which row and why.
//
// Round 12201's guard drove a whole landing in a bare fixture repository to prove this. That fixture has fallen behind the
// landing it drives - the row write reads the tip copy, so the fixture's base needs a ledger; preflight runs
// check-manifest-declared.py; it demands a patch module declaring every base hash; and the gate then refuses a bare tree
// outright. The guard could not reach the behaviour it was written for, and its red read like a defect in land.py.
//
// So it reaches the step by the shortest seam that still exercises it, which is what main asked for: the write itself
// (`merge_ledger_with_tip`, which reads the tip copy and fails when it cannot write) and the sentence the landing prints
// for that failure (`ledger_row_refusal`, extracted to module level in round 13415 so a test could reach it at all). The
// wiring - that the landing prints this sentence when the write returns False - is one line in `_keep_ledger_row`, and
// the sentence is asserted here word for word rather than by its presence in the source.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');

const py = (body) => {
  const file = path.join(os.tmpdir(), 'ledgerstep-' + process.pid + '-' + body.length + '.py');
  fs.writeFileSync(file, `
import sys, json, importlib.util
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
${body}
`);
  try {
    return JSON.parse(execFileSync('python3', [file], { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());
  } catch (e) {
    throw new Error('python failed: ' + ((e.stderr || '') + (e.stdout || '') + e.message).slice(0, 500));
  }
};

// A repository whose origin/main has no rounds/NUMBERS.md: the row write reads the tip copy, that read is what fails, and
// the function returns False - the shape w2's 11934 had. (A write that fails for another reason - the path being a
// directory, say - raises out of the function instead of returning False; that is a separate hole, reported and not this
// round's.)
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ledgerstep-'));
const origin = path.join(dir, 'origin.git');
const work = path.join(dir, 'work');
execFileSync('git', ['init', '--bare', '-q', origin]);
execFileSync('git', ['clone', '-q', origin, work]);
const git = (...a) => execFileSync('git', a, { cwd: work, encoding: 'utf8' });
git('config', 'user.email', 'test@example.invalid');
git('config', 'user.name', 'ledger step');
fs.writeFileSync(path.join(work, 'index.html'), '<!doctype html><title>t</title>\n');
git('add', '-A');
git('commit', '-q', '-m', 'base');
git('branch', '-M', 'main');
git('push', '-q', '-u', 'origin', 'main');
git('fetch', '-q', 'origin');

const r = py(`
out = {}
out['wrote'] = m.merge_ledger_with_tip(${JSON.stringify(work)}, '990001', 'w4', 'a fixture round that cannot record its row')
out['said'] = m.ledger_row_refusal('990001', out['wrote'])
print(json.dumps(out))
`);

assert.equal(r.wrote, false,
  'the ledger write fails when rounds/NUMBERS.md cannot be written, rather than reporting a row it did not write: ' + JSON.stringify(r.wrote));

const WANT = 'round 990001 could not be written into rounds/NUMBERS.md, so this landing would merge without its row. '
  + 'The write reads the tip copy with git show origin/main:rounds/NUMBERS.md, and that read is what failed '
  + '(merge_ledger_with_tip returned False). Fetch and re-apply, or write the row by hand - but do not land without it: '
  + 'nothing was committed.';
assert.equal(r.said, WANT, 'and the landing says which round, which file, why, and that nothing was committed: ' + JSON.stringify(r.said));
assert.match(r.said, /nothing was committed.$/, 'the last thing it says is that nothing was committed: ' + r.said);

console.log('round12201: a landing that cannot record its row gets False from the write and the sentence that refuses it');
