/* Round 13102 (w14): a whole-file declaration that drops another lane's line is refused, by name.

   mkpatch writes WHOLEFILE_n = "<path> <base sha> <result sha>" with the base hash from the tree and the result hash from
   whatever file it is handed, so preflight's comparison of the declared base hash against the base is true by construction.
   Nothing compared the RESULT against the base, and a whole-file replacement carries no context lines - so a stale copy and
   an intended rewrite are the same bytes to it. That is how 13091 reverted 13088's change to tests/fake-player-iframe.cjs
   and landed green, with a red guard left on main for the next lane to find.

   Both ways, because a refusal that fires on a legitimate rewrite is how a desk fix gets routed around:
   - a module whose whole-file result drops a line the module does not account for is refused, naming the file and the line;
   - the same module with that line carried in its REMOVED record is not refused.
*/
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const cp = require('node:child_process');

const { fixtureRepo } = require('./fixture-repo.cjs');

const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const fx = fixtureRepo();
const KEPT = 'docs/lane-notes/ci.md';
const OTHER = 'CONTRIBUTING.md';

// The base carries the other lane's line; this round's whole-file copy is taken from a tree that does not have it.
const baseKept = cp.execFileSync('git', ['cat-file', 'blob', fx.head + ':' + KEPT], { cwd: fx.dir, encoding: 'utf8' });
const baseOther = cp.execFileSync('git', ['cat-file', 'blob', fx.head + ':' + OTHER], { cwd: fx.dir, encoding: 'utf8' });
const baseLines = baseKept.split('\n').filter((l) => l);
const stale = baseLines.slice(1);   // the copy was taken before the base's first line existed
assert.ok(stale.length === baseLines.length - 1, 'the stale copy really is missing a line of the base');
fs.writeFileSync(path.join(fx.dir, KEPT), stale.join('\n') + '\n');
fs.appendFileSync(path.join(fx.dir, OTHER), '\nround 13102 probe line\n');

const droppedLine = baseLines[0];
assert.ok(droppedLine, 'there is a line the stale copy drops: ' + JSON.stringify(baseKept.slice(0, 80)));

// The dropped line has to be distinctive, or the module's own text accounts for it by accident and the check has nothing
// to refuse: assert that before running anything.
assert.ok(droppedLine && droppedLine.length > 3, 'the dropped line is a real line: ' + JSON.stringify(droppedLine));

const moduleFor = (carry) => {
  const p = path.join(fx.dir, 'module.py');
  const lines = [
    `WHOLEFILE_0 = "${KEPT} ${sha(baseKept)} ${sha(fs.readFileSync(path.join(fx.dir, KEPT)))}"`,
    `WHOLEFILE_1 = "${OTHER} ${sha(baseOther)} ${sha(fs.readFileSync(path.join(fx.dir, OTHER)))}"`,
    `BASEFILE_2 = "rounds/NUMBERS.md ${sha(cp.execFileSync('git', ['cat-file', 'blob', fx.head + ':rounds/NUMBERS.md'], { cwd: fx.dir, encoding: 'utf8' }))}"`,
  ];
  if (carry) {
    lines.push('REMOVED = r"""', droppedLine, '"""');
  }
  const moduleText = lines.join('\n');
  assert.equal(moduleText.split('\n').filter((l) => l === droppedLine).length, carry ? 1 : 0,
    'the module carries the dropped line only when the case says it does: ' + JSON.stringify(droppedLine));
  fs.writeFileSync(p, lines.join('\n') + '\n');
  return p;
};

const w = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'r13102-'));
const msg = path.join(w, 'm.txt');
const title = path.join(w, 't.txt');
const body = path.join(w, 'b.txt');
fs.writeFileSync(msg, 'Round 990003: a whole-file copy that drops a line is refused\n\nBody.\n');
fs.writeFileSync(title, 'Round 990003: a whole-file copy that drops a line is refused\n');
fs.writeFileSync(body, 'Body.\n');

const common = ['--branch', 'probe', '--base', fx.head, '--files', KEPT, OTHER,
  '--message-file', msg, '--title-file', title, '--body-file', body, '--no-prep', '--no-guards', '--no-watch'];
const env = { ...fx.env, VP_CALL_BUDGET: '900', VP_NODE_PATH: '/downloads/vp/node_modules',
  GIT_AUTHOR_EMAIL: '226649017+bhedanikhilkumar-code@users.noreply.github.com',
  GIT_COMMITTER_EMAIL: '226649017+bhedanikhilkumar-code@users.noreply.github.com' };

// 1. the stale whole-file copy: refused, naming the file and the line it would take out
const staleRun = fx.run(common.concat(['--patch', moduleFor(false)]), { env });
const staleText = String(staleRun.stdout) + String(staleRun.stderr);
assert.notEqual(staleRun.status, 0, 'a whole-file copy that drops an unaccounted line stops the landing: ' + staleText);
assert.match(staleText, /as a whole file, and the copy it carries drops a line/, 'and says the whole-file declaration is the problem: ' + staleText);
assert.ok(staleText.includes(KEPT), 'and names the file: ' + staleText);
assert.ok(staleText.includes(droppedLine.slice(0, 40)), 'and names the line it would drop: ' + staleText);

assert.deepStrictEqual(fx.pushed(), [], 'the refused landing pushed nothing: ' + JSON.stringify(fx.calls()));

// 2. the same rewrite with the line accounted for: not refused for this reason, whatever else the call then does
const carriedRun = fx.run(common.concat(['--patch', moduleFor(true)]), { env });
const carriedText = String(carriedRun.stdout) + String(carriedRun.stderr);
assert.doesNotMatch(carriedText, /as a whole file, and the copy it carries drops a line/,
  'a whole-file rewrite whose removed line the module carries is not refused: ' + carriedText);
fx.cleanup();
console.log('round 13102: a whole-file declaration that drops a line no patch script accounts for stops the landing, '
  + 'naming the file and the line, and a rewrite that carries the line is not refused');
