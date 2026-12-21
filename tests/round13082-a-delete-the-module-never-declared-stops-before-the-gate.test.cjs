/* Round 13082 (w14): a --delete the patch module never declared stops the landing before the gate.

   Measured on the night of 20 Dec: a bundle round deletes the bundle it retires, and mkpatch only declares a path it was
   given. A prep that passed the file list but not the delete target therefore wrote a module with no hash pair for a 12 MB
   bundle, and the gate fell back to auditing every removed line of it - 78,839 of them, one grep each. Three attempts were
   killed at 116 s, 114 s and 100 s with no verdict between them; with the delete target passed to mkpatch the same gate
   passed in 52 s. A warning about the BASEFILE shape already existed and nobody read it, which is the lesson of the night:
   a line a lane can read past is not a check.

   Six cases, and the ones that keep the refusal honest are the ones where it must NOT fire:
   - the module never mentions the deleted path: refuse, name the path, name the module, and say the line to write;
   - the module declares it the right way, WHOLEFILE_n = "<path> <base sha> absent": do not refuse for this reason;
   - the module declares it as BASEFILE_n: refuse with the same sentence. Before this round preflight accepted that shape and
     answered an undeclared delete with "Add BASEFILE_n = ...", which is the declaration the gate then dies on;
   - --gate-only with an undeclared delete: refuse as well. The committing path was refused (with the wrong advice) while
     --gate-only skipped the declaration check entirely, and that is the path the night was lost on.
*/
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { fixtureRepo } = require('./fixture-repo.cjs');

const fx = fixtureRepo();
const DELETED = 'docs/lane-notes/ci.md';          // a real file at the base, and not a boot file
const CHANGED = 'README.md';

const msg = path.join(fx.work, 'm.txt');
const title = path.join(fx.work, 't.txt');
const body = path.join(fx.work, 'b.txt');
fs.writeFileSync(body, 'Body.\n');
fs.writeFileSync(msg, 'Round 990001: a delete the module never declared stops before the gate\n\nBody.\n');
fs.writeFileSync(title, 'Round 990001: a delete the module never declared stops before the gate\n');

// The round's own change: one line appended to a doc, so the landing has something to commit.
fs.appendFileSync(path.join(fx.dir, CHANGED), '\nround 13082 probe line\n');
fs.unlinkSync(path.join(fx.dir, DELETED));

const deletedText = require('node:child_process').execFileSync('git', ['cat-file', 'blob', fx.head + ':' + DELETED],
  { cwd: fx.dir, encoding: 'utf8' });
const baseSha = require('node:crypto').createHash('sha256')
  .update(require('node:child_process').execFileSync('git', ['cat-file', 'blob', fx.head + ':' + DELETED],
    { cwd: fx.dir, encoding: 'utf8' })).digest('hex');
const readmeSha = require('node:crypto').createHash('sha256')
  .update(fs.readFileSync(path.join(fx.dir, CHANGED))).digest('hex');
const baseReadme = require('node:crypto').createHash('sha256')
  .update(require('node:child_process').execFileSync('git', ['cat-file', 'blob', fx.head + ':' + CHANGED],
    { cwd: fx.dir, encoding: 'utf8' })).digest('hex');

const moduleWith = (lines) => {
  const p = path.join(fx.dir, 'module.py');
  fs.writeFileSync(p, '# probe module\n' + lines.join('\n') + '\n');
  return p;
};

const call = (args) => fx.run(args, { env: { ...fx.env, VP_CALL_BUDGET: '15' } });
const common = ['--branch', 'probe', '--base', fx.head, '--files', CHANGED, '--delete', DELETED,
  '--message-file', msg, '--title-file', title, '--body-file', body, '--no-guards', '--no-watch', '--no-prep'];

// 1. the module never mentions the deleted path: this is the shape that cost three attempts and a night
moduleWith([`WHOLEFILE_0 = "${CHANGED} ${baseReadme} ${readmeSha}"`]);
const undeclared = call(common.concat(['--patch', path.join(fx.dir, 'module.py')]));
const undeclaredText = String(undeclared.stdout) + String(undeclared.stderr);
assert.notEqual(undeclared.status, 0, 'a delete the module never declared stops the landing: ' + undeclaredText);
assert.match(undeclaredText, /is in --delete|does not declare the deletion/,
  'and says the path is a deletion the module never declared: ' + undeclaredText);
assert.doesNotMatch(undeclaredText, /Add BASEFILE_n/,
  'and does not send the lane to BASEFILE_n, which is the declaration the gate then dies on: ' + undeclaredText);
assert.match(undeclaredText, new RegExp(DELETED.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')),
  'and names the path: ' + undeclaredText);
assert.match(undeclaredText, /WHOLEFILE/,
  'and names the declaration that is missing: ' + undeclaredText);
assert.match(undeclaredText, /mkpatch/,
  'and says how the declaration gets written, so the lane is not left to work it out: ' + undeclaredText);
assert.deepStrictEqual(fx.pushed(), [], 'nothing was pushed: ' + JSON.stringify(fx.calls()));

// 2. declared the right way: the refusal does not fire, whatever else the call then does with a 15 s budget
moduleWith([`WHOLEFILE_0 = "${CHANGED} ${baseReadme} ${readmeSha}"`,
  `WHOLEFILE_1 = "${DELETED} ${baseSha} absent"`]);
const declared = call(common.concat(['--patch', path.join(fx.dir, 'module.py')]));
const declaredText = String(declared.stdout) + String(declared.stderr);
assert.doesNotMatch(declaredText, /is in --delete/,
  'a path declared WHOLEFILE_1 = "<path> <base sha> absent" is not refused: ' + declaredText);

// 3. declared as BASEFILE, which preflight accepts and the gate then audits line by line: refused, same sentence
moduleWith([`WHOLEFILE_0 = "${CHANGED} ${baseReadme} ${readmeSha}"`,
  `BASEFILE_1 = "${DELETED} ${baseSha}"`]);
const basefiled = call(common.concat(['--patch', path.join(fx.dir, 'module.py')]));
const basefiledText = String(basefiled.stdout) + String(basefiled.stderr);
assert.notEqual(basefiled.status, 0, 'a delete declared BASEFILE_* stops the landing: ' + basefiledText);
assert.match(basefiledText, /does not declare the deletion/, 'with the refusal sentence, not a warning: ' + basefiledText);
assert.doesNotMatch(basefiledText, /Add BASEFILE_n/, 'and never with the BASEFILE advice: ' + basefiledText);

// 4. --gate-only: the declaration check must run here too, because the gate reads the module whatever the call commits
moduleWith([`WHOLEFILE_0 = "${CHANGED} ${baseReadme} ${readmeSha}"`]);
const gateOnly = call(common.concat(['--patch', path.join(fx.dir, 'module.py'), '--gate-only']));
const gateOnlyText = String(gateOnly.stdout) + String(gateOnly.stderr);
assert.notEqual(gateOnly.status, 0, '--gate-only with an undeclared delete stops too: ' + gateOnlyText);
assert.match(gateOnlyText, /does not declare the deletion/,
  'and names the declaration, before the gate spends a wall on it: ' + gateOnlyText);

// 5. a deletion whose removed lines the module carries: the gate's other route, so not refused
const carriedLines = deletedText.split('\n').filter((l) => l.length);
assert.ok(carriedLines.length > 0, 'the deleted file has lines for the module to carry');
const carried = call(common.concat(['--patch', moduleWith([
  `WHOLEFILE_0 = "${CHANGED} ${baseReadme} ${readmeSha}"`,
  'REMOVED = r\"\"\"'].concat(carriedLines).concat(['\"\"\"']))]));
const carriedText = String(carried.stdout) + String(carried.stderr);
assert.doesNotMatch(carriedText, /does not declare the deletion/,
  'a deletion whose removed lines the module carries is not refused - that is the gate\'s other route: ' + carriedText);

// 6. a kept file that only removes lines is a change, not a deletion, and is not read as one
const kept = call(common.concat(['--patch', moduleWith([
  `WHOLEFILE_0 = "${CHANGED} ${baseReadme} ${readmeSha}"`,
  `WHOLEFILE_1 = "${DELETED} ${baseSha} absent"`])]));
const keptText = String(kept.stdout) + String(kept.stderr);
assert.doesNotMatch(keptText, /does not declare the deletion/,
  'a --files entry that removes a line is not a deletion: ' + keptText);

assert.deepStrictEqual(fx.pushed(), [], 'no case pushed anything: ' + JSON.stringify(fx.calls()));
fx.cleanup();

console.log('round 13082: a --delete with no WHOLEFILE "<path> <sha> absent" stops the landing before the gate - '
  + 'in a committing call and in --gate-only - names the path, the declaration and mkpatch, refuses the BASEFILE shape, '
  + 'and does not fire on the declaration it asks for');
