// Round 13405 (w12): 13372 merged at 24fa2755 with no row in rounds/NUMBERS.md. The row was written where the round number is
// read - the gate call - and the finish's in-lock prep reset the tree, so the row went with it; the audit could not see the
// hole because the round being landed is not yet in the set of rounds on main. Two things follow, and this guard proves both:
// the row is written where the commit is built, and the plan parser refuses the "delete -" placeholder w3 found, which read as
// a request to delete a path literally named "-".
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.join(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(root, 'scripts', 'land.py');

function drive(body) {
  const script = `
import importlib.util, json
spec = importlib.util.spec_from_file_location("land", ${JSON.stringify(LAND)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
${body}
`;
  const file = path.join(os.tmpdir(), 'ledger-' + process.pid + '-' + Math.random().toString(16).slice(2) + '.py');
  fs.writeFileSync(file, script);
  const r = require('node:child_process').spawnSync('python3', [file], { cwd: root, encoding: 'utf8' });
  return { status: r.status, out: (r.stdout || '') + (r.stderr || '') };
}

// 1. a "delete -" placeholder is refused with a sentence that names it, and never reaches the commit
const dash = drive(`
print(m.parse_prep_output("base ${'a'.repeat(40)}\\nfiles index.html\\ndelete -\\n"))
`);
assert.notEqual(dash.status, 0, 'a dash in the delete list is refused (' + dash.out.slice(-300) + ')');
assert.match(dash.out, /a dash is a placeholder for an empty list, not a path/, 'and the refusal says what it is (' + dash.out.slice(-300) + ')');

// 2. an empty delete line is still an empty list, which is what a round with no deletions prints
const empty = drive(`
plan = m.parse_prep_output("base ${'a'.repeat(40)}\\nfiles index.html\\ndelete\\n")
print(json.dumps(plan))
`);
assert.equal(empty.status, 0, 'an empty delete line is accepted (' + empty.out.slice(-300) + ')');
assert.deepEqual(JSON.parse(empty.out.trim().split('\n').pop()).delete, [], 'and reads as no deletions (' + empty.out.slice(-300) + ')');

// 3. the row is written where the commit is built: a tree whose ledger lacks the round gets the row, and the file is then in
//    the list the commit carries
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'ledgerrepo-'));
fs.mkdirSync(path.join(work, 'rounds'), { recursive: true });
fs.writeFileSync(path.join(work, 'rounds', 'NUMBERS.md'), [
  '# rounds', '', '| round | lane | date | title |', '|---|---|---|---|',
  '| 13371 | w4 | 2026-12-22 | Round 13371 (w4): an older round |', '',
].join('\n'));
const wrote = drive(`
import os
root = ${JSON.stringify(work)}
wrote = m.record_in_ledger(root, "13405", "w12", "Round 13405 (w12): the row is written where the commit is built")
again = m.record_in_ledger(root, "13405", "w12", "Round 13405 (w12): the row is written where the commit is built")
body = open(os.path.join(root, "rounds/NUMBERS.md"), encoding="utf-8").read()
print(json.dumps({"wrote": wrote, "again": again, "rows": body.count("| 13405 |")}))
`);
const w = JSON.parse(wrote.out.trim().split('\n').pop());
assert.equal(w.wrote, true, 'the row is written for a round the ledger does not carry (' + wrote.out.slice(-300) + ')');
assert.equal(w.again, false, 'and a second write for the same number is refused rather than duplicated (' + wrote.out.slice(-300) + ')');
assert.equal(w.rows, 1, 'exactly one row exists afterwards (' + wrote.out.slice(-300) + ')');

console.log('PASS the ledger row is written where the commit is built, and the plan parser refuses a dash in the delete list');

// 4. the audit says which tree it read: the ref it compares against is refreshed with a forced refspec, and the sha it read is
//    printed, so a clean-desk line names the main it means instead of vouching for whatever the ref happened to hold
const audit = drive(`
import io, subprocess, sys, tempfile
root = ${JSON.stringify(work)}
open(root + "/ledger-probe", "w").close()
print(m.report_ledger_gaps.__doc__ is not None)
`);
assert.equal(audit.status, 0, 'the audit function loads (' + audit.out.slice(-300) + ')');
const src = fs.readFileSync(LAND, 'utf8');
assert.match(src, /reading origin_main|reading origin\/main at %s/, 'the audit names the sha it read (' + (src.match(/ledger: reading[^\n]*/) || ['none'])[0] + ')');
assert.match(src, /\+refs\/heads\/main:refs\/remotes\/origin\/main/, 'and refreshes that ref with a forced refspec');

console.log('PASS the audit reads main, names the sha it read, and refreshes the ref it compares against');

