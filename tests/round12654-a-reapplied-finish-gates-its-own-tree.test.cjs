// Round 12654 (w4): a finish call that re-applied the round onto a moved tip gates its own tree instead of refusing itself.
//
// A split landing gates in one call and commits in the next. When main moves in files the round does not touch, the finish
// call resets to the new tip, re-applies the round and re-runs the round's test on the tree it will commit - and then the
// --from-gate check refused it, because the gate report names the base the gate saw. The tool proved the tree and threw the
// proof away; w5 lost three slots that way in one night.
//
// The check is not removed, it is asked of the tree it is true of:
//   - a call that re-applied onto a moved tip has a report for bytes that will not be committed, so the report is void and
//     the gate runs again, on the re-applied tree and against the base it commits on;
//   - a call that did NOT re-apply still has to match the base its report names.
//
// Both cases drive the real entry path: land.py runs as it does in a landing, with --repo-dir at a scratch repo whose origin
// moves the way main does. The gate there is a stub that records the base it was asked to gate, because this guard is about
// the decision land.py makes around the gate; the gate's own rules have their own guards.
const assert = require('assert');
const { execFileSync, spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(ROOT, 'scripts', 'land.py');
const ENV = { ...process.env, PYTHONDONTWRITEBYTECODE: '1', VP_CALL_BUDGET: '900' };
delete ENV.VP_LAND_REEXEC;  // the scratch repo has no land.py of its own to re-exec into
const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8' }).trim();

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'reapplied-finish-'));
const work = path.join(tmp, 'work');
const bare = path.join(tmp, 'origin.git');
const gateLog = path.join(tmp, 'gate.log');
const msg = path.join(tmp, 'm.txt');
const title = path.join(tmp, 't.txt');
const body = path.join(tmp, 'b.txt');
const report = path.join(tmp, 'report.json');

fs.mkdirSync(path.join(work, 'docs'), { recursive: true });
fs.mkdirSync(path.join(work, 'scripts'), { recursive: true });
/* Round 13613 (w3-storage, from main): the landing now writes the round's row into rounds/NUMBERS.md from the tip copy
   (git show origin/main:rounds/NUMBERS.md), and a fixture without that file made merge_ledger_with_tip return False -
   so the probe aborted at the ledger and never reached the re-applied gate it is about. The ledger is here so the read
   succeeds; every assertion below is unchanged. */
fs.mkdirSync(path.join(work, 'rounds'), { recursive: true });
fs.writeFileSync(path.join(work, 'rounds', 'NUMBERS.md'), '| round | lane | date | what changed |\n|---|---|---|---|\n');
git(work, 'init', '-q', '-b', 'main');
git(work, 'config', 'user.email', 'guard@example.invalid');
git(work, 'config', 'user.name', 'guard');
fs.writeFileSync(path.join(work, 'docs', 'OTHER.md'), "another lane's file\n");
fs.writeFileSync(path.join(work, 'docs', 'ROUND.md'), 'this round does not touch OTHER.md\n');
// a prep prints its base and its files, the way every prep in this repo does, or land.py refuses the plan
fs.writeFileSync(path.join(work, 'prep.sh'),
  '#!/bin/sh\nprintf "prep: the round re-applied onto the tip\\n"\nprintf "a new doc\\n" > docs/NEW.md\n'
  + 'printf "base %s\\n" "$(git rev-parse HEAD)"\nprintf "files docs/NEW.md\\n"\n');
fs.writeFileSync(path.join(work, 'scripts', 'prepush-check.sh'),
  '#!/bin/sh\nprintf "%s\\n" "$*" >> "$GATE_LOG"\nprintf "prepush-check: OK stub gate\\n"\nexit 0\n');
git(work, 'add', '-A');
git(work, 'commit', '-qm', 'base');
const oldBase = git(work, 'rev-parse', 'HEAD');
git(tmp, 'init', '-q', '--bare', bare);
git(work, 'remote', 'add', 'origin', bare);
git(work, 'push', '-q', 'origin', 'main');
// main moves, in a file this round does not touch
fs.writeFileSync(path.join(work, 'docs', 'OTHER.md'), 'another lane moved it\n');
git(work, 'add', '-A');
git(work, 'commit', '-qm', 'another lane');
const newTip = git(work, 'rev-parse', 'HEAD');
git(work, 'push', '-q', 'origin', 'main');
// and the worktree goes back to the base the gate saw: what a split landing looks like when main has moved under it
git(work, 'reset', '-q', '--hard', oldBase);
git(work, 'fetch', '-q', 'origin');

/* Round 13170 (w6): the probe's title carried no round number and its message opened "Round 0:" - one digit - and
   round 12755 made a landing whose title and message name no round number a refusal before the gate, because such a
   landing gets no claim check, no row in rounds/NUMBERS.md and nothing for the post-merge audit to find. The number is
   read by ROUND_IN_SUBJECT, which wants four to six digits, and from the title or the message - so a probe that fixes
   only one of the two lines still passes and hides the trap. Both lines carry this guard's own round. */
fs.writeFileSync(msg, 'Round 12654: the re-applied finish probe\n');
fs.writeFileSync(title, 'Round 12654: the re-applied finish probe\n');
fs.writeFileSync(body, 'A probe body.\n');
const reportFor = (base) => fs.writeFileSync(report, JSON.stringify({
  base, tree_hash: 'a'.repeat(40), gate: 'prepush-check: OK from the gate call',
  files: ['docs/NEW.md'], delete: [], patch: [], test: [], smoke_ok: true,
}));
const run = (base, extra) => spawnSync('python3', [LAND, '--repo-dir', work, '--branch', 'lane4/gate-probe',
  '--base', base, '--message-file', msg, '--title-file', title, '--body-file', body,
  '--from-gate', report, '--allow-taken-round'].concat(extra || []),
  { cwd: work, encoding: 'utf8', env: { ...ENV, GATE_LOG: gateLog } });

// 1. the case that used to die: the round re-applies onto the moved tip, and the finish gates that tree and goes on
reportFor(oldBase);
const accepted = run(oldBase, ['--prep', 'sh ./prep.sh', '--gate-only']);
const accOut = String(accepted.stdout || '') + String(accepted.stderr || '');
assert.strictEqual(accepted.status, 0, 'a re-applied finish should get past the gate: ' + accOut.slice(-700));
assert.ok(/re-applied on the new tip/.test(accOut), 'the landing should say it re-applied: ' + accOut.slice(-700));
assert.ok(/the report describes a tree that will not be committed/.test(accOut),
  'the landing should say the report is void for this tree: ' + accOut.slice(-700));
assert.ok(!/the two are not the same landing/.test(accOut),
  'the re-applied finish must not be refused by the base the report names: ' + accOut.slice(-700));
assert.ok(/gating the tree at/.test(accOut), 'the gate should run on the re-applied tree: ' + accOut.slice(-700));
const gateLine = fs.readFileSync(gateLog, 'utf8').trim();
assert.ok(gateLine.includes(newTip), 'the gate should be asked to gate the tree on the new tip, not the old base: ' + gateLine);
assert.ok(gateLine.includes('--ref ' + newTip), 'and it should be told the base that tree was built from: ' + gateLine);

// 2. the case that must still refuse: a call that did not re-apply, naming a base its report does not
git(work, 'reset', '-q', '--hard', newTip);
reportFor(oldBase);
const refused = run(newTip, ['--no-prep', '--gate-only']);
const refOut = String(refused.stdout || '') + String(refused.stderr || '');
assert.notStrictEqual(refused.status, 0, 'a report for another base should still refuse: ' + refOut.slice(-500));
assert.ok(/the two are not the same landing/.test(refOut),
  'the refusal should say the report and the call are different landings: ' + refOut.slice(-500));
assert.ok(/Nothing was committed/.test(refOut), 'the refusal should say nothing was committed');

fs.rmSync(tmp, { recursive: true, force: true });
console.log('round 12654: a re-applied finish gates its own tree on the base it commits on, and a call that did not '
  + 're-apply is still refused for a report that names another base');
