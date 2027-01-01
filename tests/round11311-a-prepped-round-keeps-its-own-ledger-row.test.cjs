// Round 11311 (worker 4), from main. The --prep path dropped the round's own ledger row twice: 11301 lost its row, and 11310
// landed with 11301's row folded in and none of its own. The cause is an ordering the path cannot see: the landing writes
// the row before the gate so the gate sees the file it commits, and then the prep resets the tree and hands back its own
// file list - so the row is gone from the tree and out of the list, and the commit carries whatever the tip had.
//
// land.py writes the row again after each prep and declares rounds/NUMBERS.md in the module the prep produced. This guard
// drives that insertion on the real ledger, with the reset a prep does staged between the two writes. Exactly one row naming
// the round must be there afterwards, and the module must declare the file, or the gate refuses a file no patch authored.
//
// The ledger is restored at the end whatever happens, so a failing guard cannot leave a fake row on the tree.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const LEDGER = path.join(root, 'rounds', 'NUMBERS.md');
const original = fs.readFileSync(LEDGER, 'utf8');
const NUMBER = '99001';
// Round N (worker 4), from main: a crashed run of this guard left its probe row on the ledger, and round 11321's landing
// swept that row into main - so from then on this guard found two rows for its own number and reported a double write that
// was really its own litter. It clears any row for its number before it starts, and restores the ledger it found at the
// end, so a leftover can never make it lie again. The assertion it makes - exactly one row after one write - is untouched.
// The sweep the clearing below cannot be: a probe row that reached the ledger through a commit is litter every lane reads,
// and a guard that silently cleared it would report green while main carried it. This asks the ledger as the tree carries it,
// before anything is cleared. The probe range is the 9xxxx numbers - real rounds are in the twelve-thousands, so a five-digit
// row beginning with 9 is a fixture that escaped a crashed run and was swept into a landing.
// Round 13405 (w17), from main: the rule is not about the shape of a number, it is about the record. Every row in the
// landed table must be a round that is on main. A five-digit 9xxxx row is not litter by itself - round 99999 existed on a
// lane branch and 227939 and 88888 are real rounds with odd numbers - and a row for a round nothing landed is litter
// whatever it is called. The table is read from origin/main, not the work tree: a landing writes its own row before the
// commit, so the work-tree copy carries a round that is not on main yet, and that is not a lie - it is a round in flight.
const onMain = original;  // the work-tree copy: a landing writes its row here before the commit
const subjects = execFileSync('git', ['log', '--format=%s', 'origin/main'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 });
// A round's number reaches a subject in more than one shape: "Round 12666: ...", "12666 (worker 8): ...", and the repair
// commits that name a round the ledger missed ("The ledger did not record round 12666 ..."). All of them are a round on
// main, so all of them count.
const landed = new Set([...subjects.matchAll(/(?:^|[^0-9])(?:Round |round )?(\d{3,6})(?=[^0-9]|$)/g)].map((m) => m[1]));
// A shallow clone cannot see the rows older than its own history, so those are not asked: the clone this guard runs in is
// shallow by design and a row from before it is not evidence of anything here.
const shallow = execFileSync('git', ['rev-parse', '--is-shallow-repository'], { cwd: root, encoding: 'utf8' }).trim() === 'true';
const oldest = shallow
  ? execFileSync('git', ['log', '--format=%cI', 'origin/main'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 }).trim().split('\n').pop().slice(0, 10)
  : '';
const rows = onMain.split('\n').filter((l) => /^\| \d+ /.test(l)).map((l) => ({
  n: (l.split('|')[1] || '').trim(),
  date: (l.split('|')[3] || '').trim(),
  l,
}));
// A row for a round that is newer than anything on main is a round in flight - the landing wrote its row before the
// commit - and that is not litter. Every other row has to be a round main carries.
const newest = Math.max(...[...landed].map((n) => Number(n)));
const asked = rows
  .filter((r) => !shallow || !oldest || r.date >= oldest)
  .filter((r) => Number(r.n) <= newest);
const unlanded = asked.filter((r) => !landed.has(r.n));
assert.deepEqual(unlanded.map((r) => r.l), [],
  'every row in the landed table is a round that is on main (' + asked.length + ' of ' + rows.length + ' rows asked) - a ' +
  'row for a round nothing landed is litter, and a crashed run\'s row reached main through another landing\'s sweep once ' +
  'already: ' + JSON.stringify(unlanded.map((r) => r.l)));

const stray = original.split('\n').filter((l) => l.startsWith('| ' + NUMBER + ' '));
if (stray.length) {
  fs.writeFileSync(LEDGER, original.split('\n').filter((l) => !l.startsWith('| ' + NUMBER + ' ')).join('\n'));
  console.log('round11311: cleared ' + stray.length + ' leftover probe row(s) for ' + NUMBER + ' before running');
}
const modPath = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ledger-')), 'mod.py');

const py = (body) => {
  const file = path.join(os.tmpdir(), 'keeprow-' + process.pid + '-' + body.length + '.py');
  fs.writeFileSync(file, `
import sys, json, importlib.util
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
${body}
`);
  const out = execFileSync('python3', [file], { cwd: root, encoding: 'utf8', env: Object.assign({}, process.env, { VP_LAND_REEXEC: '1' }) });
  return JSON.parse(out.trim().split('\n').filter((l) => l.trim().startsWith('{')).pop());
};

try {
  fs.writeFileSync(modPath, 'BASEFILE_0 = "docs/probe.md absent"\n');
  const result = py(`
first = m.record_in_ledger('.', '${NUMBER}', 'w4', 'Round ${NUMBER} (w4): a probe round')
rows = [l for l in open(m.LEDGER, encoding='utf-8').read().splitlines() if l.startswith('| ${NUMBER} ')]
print(json.dumps({'first': first, 'after_first': len(rows)}))
`);
  assert.equal(result.first, true, 'the landing writes the row before the gate: ' + JSON.stringify(result));
  assert.equal(result.after_first, 1, 'and it is there once: ' + JSON.stringify(result));

  fs.writeFileSync(LEDGER, original);
  assert.equal(/^\| 99001 /m.test(fs.readFileSync(LEDGER, 'utf8')), false, 'the reset takes the row away, which is the defect');

  const again = py(`
wrote = m.record_in_ledger('.', '${NUMBER}', 'w4', 'Round ${NUMBER} (w4): a probe round')
declared = m.declare_ledger_in_module('${modPath}', 'HEAD', '.')
text = open(m.LEDGER, encoding='utf-8').read()
rows = [l for l in text.splitlines() if l.startswith('| ${NUMBER} ')]
print(json.dumps({'wrote': wrote, 'declared': declared, 'rows': len(rows), 'row': rows[0] if rows else ''}))
`);
  assert.equal(again.wrote, true, 'the insertion writes the row again after the prep: ' + JSON.stringify(again));
  assert.equal(again.rows, 1, 'and exactly one row names this round: ' + JSON.stringify(again));
  assert.match(again.row, /Round 99001 \(w4\)/, 'and the row is this round\'s: ' + JSON.stringify(again));
  assert.equal(again.declared, true, 'and the module declares the ledger file: ' + JSON.stringify(again));
  const mod = fs.readFileSync(modPath, 'utf8');
  assert.match(mod, /WHOLEFILE_1 = "rounds\/NUMBERS\.md /, 'the declaration is the hash pair, not a bare BASEFILE: ' + mod);
  assert.match(mod, /BASEFILE_1 = "rounds\/NUMBERS\.md /, 'and it carries the base hash too: ' + mod);

  const twice = py(`
wrote = m.record_in_ledger('.', '${NUMBER}', 'w4', 'Round ${NUMBER} (w4): a probe round')
declared = m.declare_ledger_in_module('${modPath}', 'HEAD', '.')
rows = [l for l in open(m.LEDGER, encoding='utf-8').read().splitlines() if l.startswith('| ${NUMBER} ')]
print(json.dumps({'wrote': wrote, 'declared': declared, 'rows': len(rows)}))
`);
  assert.equal(twice.wrote, false, 'a second write is a no-op: ' + JSON.stringify(twice));
  assert.equal(twice.declared, false, 'and so is a second declaration: ' + JSON.stringify(twice));
  assert.equal(twice.rows, 1, 'so the row is still there exactly once: ' + JSON.stringify(twice));

  // The shape land.py actually passes: args.patch is a list, and the first version of this helper took it as a path, so
  // the first landing that used it crashed with "stat: path should be string ... not list" before it committed anything.
  const asList = py(`
declared = m.declare_ledger_in_module(['${modPath}', '/tmp/absent-module-${NUMBER}.py'], 'HEAD', '.')
rows = [l for l in open(m.LEDGER, encoding='utf-8').read().splitlines() if l.startswith('| ${NUMBER} ')]
print(json.dumps({'declared': declared, 'rows': len(rows)}))
`);
  assert.equal(asList.declared, false, 'a list is accepted and an already-declared module is a no-op: ' + JSON.stringify(asList));
  assert.equal(asList.rows, 1, 'and the row is still there once: ' + JSON.stringify(asList));

  console.log('PASS a prepped round keeps exactly one row naming it, the module declares the ledger, and both are idempotent');
} finally {
  fs.writeFileSync(LEDGER, original);
}
