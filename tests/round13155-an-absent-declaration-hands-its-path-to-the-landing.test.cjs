// GUARD-NEEDS-LANDING: it runs three whole landings and needs them to complete
// Round 13155 (w4), from main: a module that declares a path absent must hand that path to the landing.
//
// w19's 13143 declared an old bundle WHOLEFILE-absent and never named it in --files. The prep really deleted the file on disk,
// so the working tree was clean and every pre-gate check passed - but the path was never handed to the landing, so the commit
// kept the blob and main carried an orphan that every gate refused until 13153 deleted it (merge 55903998). A declaration is
// not a change, and a clean tree is not evidence that a deletion travelled.
//
// Three cases at the fixture, and the two that must NOT fire are the reason it is not a one-way guard: the path is in --files
// and the deletion travels; the path is in neither and the landing refuses naming both fixes; the base never had the path, so
// there is nothing to delete and the declaration is allowed.
// GUARD-BUDGET: 90 s - three whole landings against the stub.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { fixtureRepo } = require('./fixture-repo.cjs');

const DELETED = 'docs/lane-notes/ci.md';   // a real file at the base
const CHANGED = 'README.md';
const NEVER = 'docs/never-existed.js';

// opts.declare: whether the module declares DELETED absent (a path the base has). opts.remove: whether the prep really
// deletes it on disk, which is the shape the hole was in - a clean tree and a commit that kept the blob.
function prepared(opts) {
  const fx = fixtureRepo();
  const msg = path.join(fx.work, 'm.txt'), title = path.join(fx.work, 't.txt'), body = path.join(fx.work, 'b.txt');
  fs.writeFileSync(body, 'Body.\n');
  fs.writeFileSync(msg, 'Round 990155 (w4): a probe landing for an absent declaration\n');
  fs.writeFileSync(title, 'Round 990155 (w4): a probe landing for an absent declaration\n');
  fs.appendFileSync(path.join(fx.dir, CHANGED), '\nround 13155 probe line\n');
  const sha = (rev, p) => crypto.createHash('sha256')
    .update(execFileSync('git', ['cat-file', 'blob', rev + ':' + p], { cwd: fx.dir })).digest('hex');
  const baseDeleted = sha(fx.head, DELETED);
  const baseReadme = sha(fx.head, CHANGED);
  const readme = crypto.createHash('sha256').update(fs.readFileSync(path.join(fx.dir, CHANGED))).digest('hex');
  if (opts.remove) fs.unlinkSync(path.join(fx.dir, DELETED));
  const mod = path.join(fx.dir, 'module.py');
  const baseNumbers = sha(fx.head, 'rounds/NUMBERS.md');
  const lines = ['# probe module',
    'BASEFILE_0 = "rounds/NUMBERS.md ' + baseNumbers + '"',
    'WHOLEFILE_0 = "' + CHANGED + ' ' + baseReadme + ' ' + readme + '"',
    'WHOLEFILE_2 = "' + NEVER + ' absent absent"'];
  if (opts.declare) lines.push('WHOLEFILE_1 = "' + DELETED + ' ' + baseDeleted + ' absent"');
  fs.writeFileSync(mod, lines.join('\n') + '\n');
  const common = ['--branch', 'probe-' + opts.branch, '--base', fx.head, '--message-file', msg, '--title-file', title,
    '--body-file', body, '--no-guards', '--no-watch', '--no-prep', '--patch', mod];
  return { fx, common };
}

// 1. declared absent, in neither --files nor --delete, and it exists at the base: refuse, naming the path and both ways out
{
  const { fx, common } = prepared({ declare: true, remove: true, branch: 'a' });
  try {
    const out = fx.run(common.concat(['--files', CHANGED]));
    const said = String(out.stdout || '') + String(out.stderr || '');
    assert.notEqual(out.status, 0, 'a declared-absent path the commit does not carry stops the landing: ' + said.slice(-700));
    assert.match(said, /is declared absent, but the commit does not carry its deletion \(it is in neither --files nor --delete\)/,
      'and says which of the two it is missing: ' + said.slice(-700));
    assert.ok(said.includes(DELETED), 'and names the path: ' + said.slice(-700));
    assert.match(said, /either name it in --delete so the deletion travels in this commit/,
      'and spells out the fix that keeps the deletion: ' + said.slice(-700));
    assert.match(said, /or drop the declaration if the base never had it/,
      'and the fix for a declaration with nothing behind it: ' + said.slice(-700));
    assert.doesNotMatch(said, /LANDED commit=/, 'and nothing landed: ' + said.slice(-300));
  } finally { try { fx.cleanup(); } catch (e) { /* gone */ } }
}

// 2. the case that ACCEPTS: the path is in --files, so the deletion travels - the landing runs to the end
{
  const { fx, common } = prepared({ declare: true, remove: true, branch: 'b' });
  try {
    const out = fx.run(common.concat(['--files', CHANGED, '--delete', DELETED]));
    const said = String(out.stdout || '') + String(out.stderr || '');
    assert.doesNotMatch(said, /is declared absent, but the commit does not carry its deletion/,
      'the refusal does not fire when the deletion travels in the commit: ' + said.slice(-700));
    assert.match(said, /LANDED commit=/, 'and the landing completes: ' + said.slice(-700));
  } finally { try { fx.cleanup(); } catch (e) { /* gone */ } }
}

// 3. the base never had the path: the declaration deletes nothing, so it is allowed without --files
{
  const { fx, common } = prepared({ declare: false, remove: false, branch: 'c' });
  try {
    const out = fx.run(common.concat(['--files', CHANGED]));
    const said = String(out.stdout || '') + String(out.stderr || '');
    assert.ok(!said.includes(NEVER + ' is declared absent'),
      'a path the base never had is not a deletion to carry: ' + said.slice(-700));
    assert.match(said, /LANDED commit=/, 'so the landing completes: ' + said.slice(-700));
  } finally { try { fx.cleanup(); } catch (e) { /* gone */ } }
}

console.log('PASS an absent declaration either travels in the commit or names a path the base never had, and nothing else lands');
