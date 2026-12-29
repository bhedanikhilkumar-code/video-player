// Round 11286 (worker 4). Round 11279 stopped the allocator believing one number that sat a thousand above the round below
// it, and it was not enough: w6's real 227939 landed and wrote its row, so the next number up, 227940, sat one above a
// number the ledger now records. The check compared each number with the one below it, so 227940 looked like an ordinary
// neighbour of a landed round, and w3 was handed 227941 and then 227942 from a run that no round had ever reached.
//
// The rule is about the run, not the number: round numbers are sequential, so the numbers a lane may take are the ones in
// the run the ledger actually lives in - the run holding the most numbers - and everything in a run above that one is
// refused together and named together. A single real row cannot lend its neighbours its own legitimacy.
//
// Driven with the subjects and the ledger handed in. The failure is the first case, and the accept cases are the ordinary
// run, a real gap under the threshold, and an old epoch below the ledger's run, which must not be named as refused.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');

const py = (body) => {
  const script = `
import sys, json, io, contextlib, importlib.util
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
${body}
`;
  const file = path.join(os.tmpdir(), 'allocrun-' + process.pid + '-' + script.length + '.py');
  fs.writeFileSync(file, script);
  try {
    const out = execFileSync('python3', [file], { cwd: root, encoding: 'utf8',
      env: Object.assign({}, process.env, { VP_LAND_REEXEC: '1' }) }).trim().split('\n');
    return JSON.parse(out.filter((l) => l.trim().startsWith('{')).pop());
  } catch (e) {
    throw new Error('python failed: ' + ((e.stderr || '') + (e.stdout || '') + e.message).slice(0, 600));
  }
};

const run = (subjects, ledger) => py(`
class Out:
    def __init__(self, text): self.stdout = text
def fake_git(*a):
    return Out(${JSON.stringify(subjects.join('\n'))})
err = io.StringIO()
with contextlib.redirect_stderr(err):
    top = m.highest_round('.', git=fake_git, ledger=${JSON.stringify(ledger)})
print(json.dumps({'top': top, 'err': err.getvalue()}))
`);

// 1. the failure: a real outlier row landed, and the numbers just above it are refused with it. This is the exact shape
//    of tonight - 227939 is w6's landed round, and 227940/227941 were handed to w3 out of the run above the ledger's.
const landed = ['Round 11272 (w4): rules', 'Round 11277 (w4): the merge line', 'Round 11279 (w4): the allocator',
  'Round 11280 (w4): the tips toast', 'Round 11282 (w4): the feature strip', 'Round 11284: the translation lookup'];
const runAbove = run(landed.concat(['Round 227939 (w6): a passport file that cannot be read says so']),
  ['11272', '11275', '11277', '11279', '11280', '11281', '11282', '11284', '227939', '227940', '227941']);
assert.equal(runAbove.top, 11284, 'the numbers above the ledger\'s run are not a ceiling: ' + JSON.stringify(runAbove));
assert.match(runAbove.err, /not believing 227939, 227940, 227941/, 'the whole run is refused together: ' + JSON.stringify(runAbove.err));
assert.match(runAbove.err, /more than 1000 above/, 'with the reason it was refused: ' + JSON.stringify(runAbove.err));

// 2. the accept case: an ordinary run of round numbers still gives its top and says nothing
const normal = run(['Round 11280 (w4): the tips toast', 'Round 11282 (w4): the feature strip'],
  ['11280', '11281', '11282']);
assert.equal(normal.top, 11282, 'an ordinary run keeps its top: ' + JSON.stringify(normal));
assert.equal(normal.err, '', 'and nothing is reported: ' + JSON.stringify(normal.err));

// 3. a real gap under the threshold is still believed, because lanes do not land in lockstep
const gap = run(['Round 11282 (w4): the feature strip'], ['11282', '11400']);
assert.equal(gap.top, 11400, 'a gap under a thousand is still a real number: ' + JSON.stringify(gap));
assert.equal(gap.err, '', 'and is not reported as refused: ' + JSON.stringify(gap.err));

// 4. an old epoch below the ledger's run is not refused and does not win: the run the ledger lives in is the long one,
//    and 903 is below it rather than above it. Without this, the fix would be a rule about the highest run, and a short
//    modern run would lose to an old one that happened to have more rows.
const epoch = run(['Round 906: an early round', 'Round 11282 (w4): the feature strip'],
  ['903', '906', '11280', '11282', '227939']);
assert.equal(epoch.top, 11282, 'the ledger\'s run wins over an old epoch and over the outlier: ' + JSON.stringify(epoch));
assert.doesNotMatch(epoch.err, /903|906/, 'and the old epoch is not named as refused: ' + JSON.stringify(epoch.err));
assert.match(epoch.err, /not believing 227939/, 'while the outlier above is still named: ' + JSON.stringify(epoch.err));

console.log('PASS the allocator refuses the whole run above the ledger\'s, and still believes an ordinary run, a real gap and an old epoch');
