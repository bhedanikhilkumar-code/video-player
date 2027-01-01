// Round 11144 (worker 4, from main). Two lanes claimed 10170 tonight and a third staged a number another lane already
// held, because "next free on main" cannot see a number that has been claimed and not landed. A ledger file on main has
// the same blindness, so the claim is a ref - creating one is atomic and the second lane is told who holds it - and the
// file is only the record of what landed.
//
// Driven against a stand-in API throughout, the way 8585 and 11138 drive the desk: no test here touches the repository's
// real refs. Each case is the one that cost somebody a round.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');

const py = (body) => {
  const script = `
import sys, json, io, contextlib, importlib.util, urllib.error
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
calls = []
refs = []
${body}
`;
  // Written to a file rather than passed with -c: the bodies carry quotes, newlines and a dict literal, and -c mangles
  // them in ways that show up as an empty stdout rather than as a message.
  const file = path.join(os.tmpdir(), 'ledger-' + process.pid + '-' + (script.length) + '.py');
  fs.writeFileSync(file, script);
  try {
    return JSON.parse(execFileSync('python3', [file], { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());
  } catch (e) {
    // A python body that stops is the case under test failing, and the reason is in its stderr rather than the stack.
    throw new Error('python failed: ' + ((e.stderr || '') + (e.stdout || '') + e.message).slice(0, 400));
  }
};

// A claim by w9 on 10170, and the highest round on main two below it: the exact collision from tonight.
const CLAIM = `
# Round 11286 (w4): this fixture carried a fixed 2026-12-17T10:00:00Z, which was five minutes before the clock the night it
# was written and eight hours before the clock the next time it ran - so the claim it means to be fresh aged into a stale
# one and the refusal it pins stopped happening. The times are relative to the run now, which is what "fresh" and "seven
# hours old" always meant.
import datetime as _dt
def _ago(hours):
    return (_dt.datetime.now(_dt.timezone.utc) - _dt.timedelta(hours=hours)).strftime('%Y-%m-%dT%H:%M:%SZ')
FRESH = _ago(0.1)
STALE_AT = _ago(7)
def fake_api(method, p, body=None, tok=None, quiet=False):  # round 13397 (w17): api() gained quiet= for a deliberate break
    calls.append((method, p))
    if '/matching-refs/' in p:
        return [{'ref': 'refs/claims/10170', 'object': {'sha': 'aa11'}}]
    if '/git/commits/' in p and '/commits/main-sha' not in p:
        return {'message': 'number 10170 claimed %s by w9 - library shelf work' % FRESH,
                'committer': {'date': FRESH}}
    if p.endswith('/git/ref/heads/main'):
        return {'object': {'sha': 'main-sha'}}
    if p.endswith('/commits/main-sha'):
        return {'commit': {'tree': {'sha': 'tree-sha'}}}
    if method == 'POST' and p.endswith('/git/commits'):
        return {'sha': 'claim-sha'}
    if method == 'POST' and p.endswith('/git/refs'):
        refs.append(body['ref'])
        return {}
    if method == 'DELETE':
        return {}
    raise urllib.error.HTTPError(p, 404, 'Not Found', {}, io.BytesIO(b''))
m.api = fake_api
m.highest_round = lambda root, git=None: 10168
# The real ledger on main carries 10169, and this case is about the claim rather than the record, so the record is
# empty here: the number this test is about is the one the claim is holding.
m.ledger_numbers_at = lambda root, ref='origin/main': {'10169'}
# Round NUMBER: the record is stubbed, not assumed empty. This fixture's number is 10170, and the real ledger has since grown a
# row for it, so claim_check refused the claim cases before it looked at the claim at all - the guard was reading a real file it
# meant to be replacing.
m.ledger_row = lambda root, number: None
`;



const numbered = py(CLAIM + `
said = m.number_sentence('.', 'tok', 'w4')
claimed = [r.rsplit('/', 1)[-1] for r in refs]
print(json.dumps({'said': said, 'claimed': claimed}))
`);
// Round 11214 changed the contract this line was written against, and the claim it makes is unchanged: the number it
// prints is free, and it names who holds the one it skipped. What changed is that the allocator no longer reserves even
// numbers for blocks (block allocation is dead) and it claims what it prints, so the number is 10171 rather than 10172
// and the first line is the number alone. If the even-number rule ever comes back, this line is the one that should go
// red first.
const firstLine = numbered.said.split('\n')[0];
assert.equal(firstLine, '10171', 'the number is alone on the first line and is the next free one: ' + numbered.said);
assert.match(numbered.said, /skipped 10169 is already in rounds\/NUMBERS.md on main/, 'a landed number is skipped: ' + numbered.said);
assert.match(numbered.said, /skipped 10170 is claimed by w9/, 'and says who holds the one it skipped: ' + numbered.said);
assert.ok(numbered.claimed.includes('10171'), 'and the number it printed is claimed before it prints it: ' + numbered.claimed);

// A round landing on a claimed number is refused before the gate, naming the holder.
const refused = py(CLAIM + `
out = {}
try:
    with contextlib.redirect_stdout(io.StringIO()):
        m.claim_check('.', 'tok', '10170', 'w4')
    out['refused'] = False
except SystemExit as e:
    out['refused'] = True
    out['code'] = e.code
print(json.dumps(out))
`);
assert.equal(refused.refused, true, 'a claimed number is refused: ' + JSON.stringify(refused));

// The lane that holds it is not refused by its own claim.
const mine = py(CLAIM + `
with contextlib.redirect_stdout(io.StringIO()):
    m.claim_check('.', 'tok', '10170', 'w9')
print(json.dumps({'ok': True}))
`);
assert.equal(mine.ok, true, 'the holder can land on its own claim');

// A claim older than six hours is reported, not obeyed, and never deleted automatically.
const stale = py(CLAIM.replaceAll('FRESH', 'STALE_AT') + `
buf = io.StringIO()
with contextlib.redirect_stdout(buf):
    m.claim_check('.', 'tok', '10170', 'w4')
print(json.dumps({'said': buf.getvalue(), 'deleted': [c for c in calls if c[0] == 'DELETE']}))
`);
assert.match(stale.said, /STALE/, 'a six-hour-old claim is called stale: ' + stale.said);
assert.match(stale.said, /--break-claim 10170 --why/, 'and names the deliberate way to free it: ' + stale.said);
assert.deepEqual(stale.deleted, [], 'and nothing is deleted automatically: ' + JSON.stringify(stale.deleted));

// Breaking a claim says who held it, when, who broke it and why - and refuses without the reason.
const broken = py(CLAIM + `
buf = io.StringIO()
with contextlib.redirect_stdout(buf):
    m.release_claim('tok', '10170', 'w4', 'w9 is dead, its box went at 15:40')
out = {'said': buf.getvalue(), 'calls': calls}
try:
    with contextlib.redirect_stdout(io.StringIO()):
        m.release_claim('tok', '10170', 'w4', '')
    out['no_why'] = 'allowed'
except SystemExit:
    out['no_why'] = 'refused'
print(json.dumps(out))
`);
assert.match(broken.said, /broke the claim on 10170 held by w9/, 'the break names the holder: ' + broken.said);
assert.match(broken.said, /by w4, because w9 is dead/, 'and who broke it and why: ' + broken.said);
assert.equal(broken.no_why, 'refused', 'and a break with no reason is refused: ' + JSON.stringify(broken.no_why));

// The ledger is the record of what landed: a number already in it is refused, and a line is added once.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'numbers-'));
fs.mkdirSync(path.join(dir, 'rounds'), { recursive: true });
fs.writeFileSync(path.join(dir, 'rounds', 'NUMBERS.md'),
  '# Round numbers\n\n| number | lane | date | round |\n| --- | --- | --- | --- |\n| 10170 | w9 | 2026-12-17 | the library shelf |\n');
const ledger = py(`
import os
d = ${JSON.stringify(dir)}
out = {}
try:
    with contextlib.redirect_stdout(io.StringIO()):
        m.claim_check(d, 'tok', '10170', 'w4')
    out['refused'] = False
except SystemExit:
    out['refused'] = True
out['added'] = m.record_in_ledger(d, '10172', 'w4', 'the number ledger itself')
out['added_again'] = m.record_in_ledger(d, '10172', 'w4', 'the number ledger itself')
out['file'] = open(os.path.join(d, 'rounds', 'NUMBERS.md'), encoding='utf-8').read()
print(json.dumps(out))
`);
assert.equal(ledger.refused, true, 'a number already in the ledger is refused');
assert.equal(ledger.added, true, 'a new number is recorded');
assert.equal(ledger.added_again, false, 'and recording it twice does not duplicate the line');
assert.match(ledger.file, /\| 10172 \| w4 \| \d{4}-\d{2}-\d{2} \| the number ledger itself \|/,
  'the line carries number, lane, date and purpose: ' + ledger.file);

console.log('round11144: a claimed number is refused, a stale claim is reported not obeyed, and the ledger records what landed');
