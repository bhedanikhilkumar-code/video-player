// Round 11297 (worker 4). At 00:09 on 2026-12-18, `land.py --count` still printed "since 2026-12-17T00:00:00+05:30": the day
// boundary was a constant in the file, so it rolled when somebody edited it rather than at midnight. Every lane quotes that
// number and the desk quotes it to the user, so a stale boundary is a wrong number in the log.
//
// The boundary is derived from the clock in IST now, with VP_DAY_START still able to pin one for a test or a replay. Driven
// from both sides of midnight, and from a UTC clock that is already tomorrow in IST - the case a naive `datetime.now()`
// gets wrong by five and a half hours.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');

const py = (body, env) => {
  const script = `
import sys, json, io, contextlib, importlib.util, datetime
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
${body}
`;
  const file = path.join(os.tmpdir(), 'daycount-' + process.pid + '-' + script.length + '.py');
  fs.writeFileSync(file, script);
  try {
    const out = execFileSync('python3', [file], { cwd: root, encoding: 'utf8',
      env: Object.assign({}, process.env, { VP_LAND_REEXEC: '1' }, env || {}) }).trim().split('\n');
    return JSON.parse(out.filter((l) => l.trim().startsWith('{')).pop());
  } catch (e) {
    throw new Error('python failed: ' + ((e.stderr || '') + (e.stdout || '') + e.message).slice(0, 500));
  }
};

const at = (iso) => py(`
now = datetime.datetime.fromisoformat(${JSON.stringify(iso)})
print(json.dumps({'start': m.day_start(now)}))
`).start;

// 1. the failure: nine minutes past midnight in IST is the new day
assert.equal(at('2026-12-18T00:09:00+05:30'), '2026-12-18T00:00:00+05:30', 'nine minutes past midnight is the new day');
// 2. the accept case: a minute before midnight is still the old one
assert.equal(at('2026-12-17T23:59:59+05:30'), '2026-12-17T00:00:00+05:30', 'a minute before midnight is still the 17th');
// 3. a UTC clock that is already tomorrow in IST: 18:30Z on the 17th is 00:00 on the 18th in India
assert.equal(at('2026-12-17T18:30:00+00:00'), '2026-12-18T00:00:00+05:30', 'a UTC clock is read as the IST day it belongs to');
// 4. and a UTC clock before that boundary is still the 17th in India
assert.equal(at('2026-12-17T18:29:00+00:00'), '2026-12-17T00:00:00+05:30', 'and a UTC clock before it is the 17th');

// 5. the sentence a lane quotes carries that boundary, not a constant
const said = py(`
class Out:
    def __init__(self, text): self.stdout = text
def fake_git(*a):
    return Out('a1b2c3 commit one\\n')
m.day_count = lambda root, sha=None, since=None: ('a1b2c3d4e5', 1, 0, False)
line = m.day_count_sentence('.', 'a1b2c3d4e5')
print(json.dumps({'line': line, 'start': m.day_start()}))
`);
assert.ok(said.line.includes(said.start), 'the sentence quotes the day boundary the clock gives: ' + said.line);
assert.match(said.line, /since \d{4}-\d{2}-\d{2}T00:00:00\+05:30/, 'and it is a midnight in IST: ' + said.line);

// 6. VP_DAY_START still pins one, for a replay or a test
const pinned = py(`
print(json.dumps({'start': m.day_start(), 'env': m.DAY_START}))
`, { VP_DAY_START: '2026-12-01T00:00:00+05:30' });
assert.equal(pinned.env, '2026-12-01T00:00:00+05:30', 'VP_DAY_START still pins the boundary: ' + JSON.stringify(pinned));

console.log('PASS the day count starts at midnight in IST from the clock, reads a UTC clock as the IST day it belongs to, and still honours VP_DAY_START');
