// Round 11302 (worker 4). The allocator names the run it refuses on every call - 227939 sits more than a thousand above the
// ledger's run - and ended that sentence with "Report it to the desk". The row exists with its own parenthetical saying where
// the number came from, so the desk already knows, and lanes kept re-reporting a known outlier as if it were news.
//
// The refusal still names the numbers and still says why; it says now that the outlier is known and ignored, so a lane has
// nothing to report about it. Driven both ways: the refused case carries the sentence, and an ordinary run prints nothing.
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
  const file = path.join(os.tmpdir(), 'knownignored-' + process.pid + '-' + script.length + '.py');
  fs.writeFileSync(file, script);
  try {
    const out = execFileSync('python3', [file], { cwd: root, encoding: 'utf8',
      env: Object.assign({}, process.env, { VP_LAND_REEXEC: '1' }) }).trim().split('\n');
    return JSON.parse(out.filter((l) => l.trim().startsWith('{')).pop());
  } catch (e) {
    throw new Error('python failed: ' + ((e.stderr || '') + (e.stdout || '') + e.message).slice(0, 500));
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

// 1. the refused case: it still names the numbers, and it says the outlier is known and ignored
const refused = run(['Round 11297 (w4): the day count', 'Round 227939 (w6): a passport file that cannot be read says so'],
  ['11290', '11296', '11297', '227939', '227940']);
assert.equal(refused.top, 11297, 'the run below is still the ceiling: ' + JSON.stringify(refused));
assert.match(refused.err, /not believing 227939, 227940/, 'the refused numbers are still named: ' + refused.err);
assert.match(refused.err, /more than 1000 above/, 'and the reason is still given: ' + refused.err);
assert.match(refused.err, /known and ignored/, 'and it says the outlier is known and ignored: ' + refused.err);
assert.doesNotMatch(refused.err, /Report it to the desk/i, 'and no longer asks the lane to report it: ' + refused.err);

// 2. the accept case: an ordinary run still says nothing at all
const normal = run(['Round 11297 (w4): the day count'], ['11290', '11297']);
assert.equal(normal.top, 11297, 'an ordinary run keeps its top: ' + JSON.stringify(normal));
assert.equal(normal.err, '', 'and nothing is printed: ' + JSON.stringify(normal.err));

console.log('PASS the refused run is named, explained, and called known and ignored, with nothing to report');
