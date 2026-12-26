// Round 13679 (w4): a landing's merge names the round it merges, or it does not merge.
//
// d6ad34b9, merged at 18:47 tonight, has the subject "Merge pull request: The drift-off sound starts whichever way the sleep timer
// pauses" - no round number anywhere in it. That round is unauditable by construction: nothing to compare a ledger row against,
// so the 18:14-18:54 audit had to skip it. subject_names_round() already refuses a commit whose subject names no round; this is the
// same question one layer up, on the title the tool builds for the PR and therefore for the merge.
//
// This drives pr_title_for, the function the landing calls: a title with a number passes through unchanged, a title without one
// refuses before the PR exists, and a stack whose titles carry numbers passes. The case that must ACCEPT is the ordinary landing.
// GUARD-BUDGET: 30 s
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const land = path.join(root, 'scripts', 'land.py');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mergetitle-'));
const titleFile = (name, text) => {
  const p = path.join(tmp, name);
  fs.writeFileSync(p, text);
  return p;
};
const numbered = titleFile('numbered.txt', 'Round 13676 (w4): a rename is one change\n');
const unnumbered = titleFile('unnumbered.txt', 'The drift-off sound starts whichever way the sleep timer pauses\n');
const stackA = titleFile('stackA.txt', 'Round 13670 (w4): the first change\n');
const stackB = titleFile('stackB.txt', 'Round 13671 (w4): the second change\n');

const probe = `
import importlib.util, io, contextlib, json
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(land)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

def call(fn):
    buf = io.StringIO()
    code = None
    try:
        with contextlib.redirect_stdout(buf), contextlib.redirect_stderr(buf):
            out = fn()
    except SystemExit as e:
        out, code = None, e.code
    return {'out': out, 'code': code, 'said': buf.getvalue()}

cases = {}
cases['numbered'] = call(lambda: m.pr_title_for(open(${JSON.stringify(numbered)}).read()))
cases['unnumbered'] = call(lambda: m.pr_title_for(open(${JSON.stringify(unnumbered)}).read()))
cases['stack'] = call(lambda: m.pr_title_for(open(${JSON.stringify(stackA)}).read(),
                                            [{'title_file': ${JSON.stringify(stackA)}}, {'title_file': ${JSON.stringify(stackB)}}]))
print('PROBE' + json.dumps(cases))
`;
const r = spawnSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8' });
const line = (r.stdout || '').split('\n').find((l) => l.startsWith('PROBE'));
assert.ok(line, 'the probe printed no result: ' + ((r.stdout || '') + (r.stderr || '')).slice(0, 900));
const c = JSON.parse(line.slice(5));

// 1. ACCEPT: an ordinary landing's title passes through, number and all.
assert.equal(c.numbered.code, null, 'a title that names its round was refused: ' + JSON.stringify(c.numbered).slice(0, 400));
assert.match(c.numbered.out || '', /Round 13676/, 'the title lost its number on the way through: ' + JSON.stringify(c.numbered.out));

// 2. A title that names no round refuses before the PR, and says why in terms of the merge.
assert.equal(c.unnumbered.code, 2, 'a title naming no round did not refuse: ' + JSON.stringify(c.unnumbered).slice(0, 400));
assert.match(c.unnumbered.said, /names no round/, 'the refusal does not say the title names no round: ' + c.unnumbered.said.slice(0, 400));
assert.match(c.unnumbered.said, /unauditable/, 'the refusal does not say why it matters: ' + c.unnumbered.said.slice(0, 400));
assert.match(c.unnumbered.said, /no pull request was opened/i, 'the refusal does not say the PR was not opened: ' + c.unnumbered.said.slice(0, 400));

// 3. ACCEPT: a stack whose titles carry numbers merges with a title naming them.
assert.equal(c.stack.code, null, 'a stack with numbered titles was refused: ' + JSON.stringify(c.stack).slice(0, 400));
assert.match(c.stack.out || '', /13671/, 'the stack title does not name the rounds it carries: ' + JSON.stringify(c.stack.out));

console.log('PASS a numbered title passes, an unnumbered one refuses before the PR with the reason, and a numbered stack passes');
