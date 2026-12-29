// Round 11279 (worker 4). w6's `--number` printed 227939, and its next call reported "the highest round on main is
// 227939", so every lane climbed from there instead of from the ledger's 11xxx. highest_round() read the last 4000
// subjects and took the maximum, so one subject carrying a six-digit number raised the ceiling for everyone - and the
// round that took it wrote it into rounds/NUMBERS.md, which made it permanent.
//
// The allocator reads the ledger with the subjects now, and refuses to believe a number that sits more than a thousand
// above the one below it: round numbers are sequential, so a gap of a thousand is a defect and not a lane that has not
// landed yet. It names what it dropped, so the number can be reported rather than silently swallowed.
//
// The three cases are driven, with the git log and the ledger handed in: a lone outlier above a real run (the failure
// this round exists for), a normal run (the case the allocator must keep accepting), and a real gap under the threshold,
// which must still be believed.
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
  const file = path.join(os.tmpdir(), 'alloc-' + process.pid + '-' + script.length + '.py');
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

// 1. the failure: a six-digit number in a subject and in the ledger, above a real run of round numbers
const outlier = run(['Round 227939 (w6): a passport file that cannot be read says so',
  'Round 11277 (w4): the merge line names the pull request'], ['227939', '11277', '11275']);
assert.equal(outlier.top, 11277, 'a lone six-digit number is not the highest round: ' + JSON.stringify(outlier));
assert.match(outlier.err, /not believing 227939/, 'and it is named rather than swallowed: ' + JSON.stringify(outlier.err));
assert.match(outlier.err, /more than 1000 above/, 'with the reason it was dropped: ' + JSON.stringify(outlier.err));

// 2. the accept case: an ordinary run of round numbers still gives its top
const normal = run(['Round 11272 (w4): rules', 'Round 11277 (w4): the merge line'], ['11272', '11277']);
assert.equal(normal.top, 11277, 'an ordinary run keeps its top: ' + JSON.stringify(normal));
assert.equal(normal.err, '', 'and nothing is reported: ' + JSON.stringify(normal.err));

// 3. a real gap under the threshold is believed, because lanes do not land in lockstep
const gap = run(['Round 11277 (w4): the merge line'], ['11277', '11400']);
assert.equal(gap.top, 11400, 'a gap under a thousand is still a real number: ' + JSON.stringify(gap));
assert.equal(gap.err, '', 'and is not reported as an outlier: ' + JSON.stringify(gap.err));

console.log('PASS the allocator drops a lone outlier, names it, and keeps believing an ordinary run and a real gap');
