// GUARD-BUDGET: 5 s - measured 1.4 s in this box's own pool on 2026-12-26, plus margin.
// Round NUMBER (worker 4), from main and w2: merge_ledger_with_tip treats the tip's rows as the floor, which is right for a
// stale snapshot and wrong for a row that should not be there - the duplicate 204 row, written under a number the allocator had
// guessed. There was no way to remove a row through a landing at all: a deletion made in a prep was restored from the tip on the
// way in. A deletion is now declared in the patch module (DELETED_ROWS) and honoured by the merge; an undeclared one is still
// restored, and now named on stdout, because a stale snapshot is the commoner case and the two look the same from the file.
//
// The landing is the real entry - scripts/land.py on a fixture repository - and the file it writes is read back.
const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ledgerdel-'));
const tokfile = path.join(dir, 'tok');
fs.writeFileSync(tokfile, 'stub-token\n');

const stub = path.join(dir, 'stub.py');
fs.writeFileSync(stub, [
  'import json, os',
  "SHA = 'a' * 40",
  'def api(method, path, body=None, tok=None):',
  "    with open(os.environ['VP_STUB_LOG'], 'a') as fh:",
  "        fh.write(json.dumps({'method': method, 'path': path, 'body': body}) + '\\n')",
  "    if method == 'GET' and '/git/matching-refs/claims' in path:",
  '        return []',
  "    if method == 'GET' and '/git/ref/heads/' in path:",
  "        return {'object': {'sha': SHA, 'type': 'commit'}}",
  "    if method == 'GET' and '/commits/' in path:",
  "        return {'commit': {'tree': {'sha': 'b' * 40}, 'committer': {'date': '2026-12-18T00:00:00Z'}}, 'sha': SHA, 'message': 'base'}",
  "    if method == 'POST' and path.endswith('/git/commits'):",
  "        return {'sha': 'c' * 40}",
  "    if method == 'POST' and path.endswith('/git/refs'):",
  "        return {'ref': 'refs/heads/x', 'object': {'sha': 'c' * 40}}",
  '    return {}',
  '',
].join('\n'));

const origin = path.join(dir, 'origin.git');
const work = path.join(dir, 'work');
execFileSync('git', ['init', '--bare', '-q', origin]);
execFileSync('git', ['clone', '-q', origin, work]);
const git = (...a) => execFileSync('git', a, { cwd: work, encoding: 'utf8' });
git('config', 'user.email', 'test@example.invalid');
git('config', 'user.name', 'ledger deletion test');
fs.writeFileSync(path.join(work, 'index.html'), '<!doctype html><title>t</title>\n');
fs.mkdirSync(path.join(work, 'scripts'), { recursive: true });
fs.mkdirSync(path.join(work, 'tests'), { recursive: true });
fs.mkdirSync(path.join(work, 'rounds'), { recursive: true });
fs.copyFileSync(path.join(root, 'scripts', 'land.py'), path.join(work, 'scripts', 'land.py'));
fs.writeFileSync(path.join(work, 'tests', 'a.test.cjs'), 'console.log("ok");\n');
// The fixture's own gates, so the landing reaches the merge instead of stopping at a check this fixture has no reason to carry.
fs.writeFileSync(path.join(work, 'scripts', 'check-manifest-declared.py'), 'import sys\nsys.exit(0)\n');
fs.writeFileSync(path.join(work, 'scripts', 'prepush-check.sh'), '#!/bin/sh\necho "prepush-check: OK - fixture"\nexit 0\n');
// The ledger as main has it: two rows, one of them the duplicate 204.
fs.writeFileSync(path.join(work, 'rounds', 'NUMBERS.md'), ['# Round numbers', '',
  '| number | lane | date | round |', '| --- | --- | --- | --- |',
  '| 100 | w2 | 2026-12-18 | an earlier round |', '| 204 | w2 | 2026-12-18 | the duplicate row |', ''].join('\n'));
git('add', '-A');
git('commit', '-q', '-m', 'fixture');
git('branch', '-M', 'main');
git('push', '-q', '-u', 'origin', 'main');
git('fetch', '-q', 'origin');
const base = git('rev-parse', 'origin/main').trim();

// The prep prints the plan and does not touch the ledger: the declaration alone is what removes the row.
const prep = path.join(dir, 'prep.sh');
fs.writeFileSync(prep, 'echo "base ' + base + '"\necho "files index.html"\n');

function land(label, declared, opts) {
  opts = opts || {};
  const mod = opts.relative ? path.join(work, 'patch-' + label + '.py') : path.join(dir, 'mod-' + label + '.py');
  const idx = execFileSync('git', ['show', 'origin/main:index.html'], { cwd: work, encoding: 'buffer' });
  fs.writeFileSync(mod, 'BASEFILE_0 = "index.html ' + crypto.createHash('sha256').update(idx).digest('hex') + '"\n'
    + (declared ? 'DELETED_ROWS = "' + declared + '"\n' : ''));
  const msg = path.join(dir, 'msg-' + label + '.txt');
  fs.writeFileSync(msg, 'Round 990200 (w4): a probe that removes a ledger row\n\nA probe.\n');
  const log = path.join(dir, 'calls-' + label + '.jsonl');
  const tool = opts.outside ? path.join(work, 'scripts', 'land.py') : 'scripts/land.py';
  const out = spawnSync('python3', [tool, '--branch', 'probe-' + label, '--lane', 'w4', '--base', base,
    '--allow-taken-round', '--message-file', msg, '--title-file', msg, '--body-file', msg,
    '--repo-dir', work, '--files', 'index.html', '--patch', opts.relative ? path.basename(mod) : mod,
    '--test', 'tests/a.test.cjs',
    '--prep', 'sh ' + prep, '--no-guards', '--no-watch'], {
    cwd: opts.outside ? dir : work, encoding: 'utf8',
    env: Object.assign({}, process.env, {
      VP_LAND_API_STUB: stub, VP_STUB_LOG: log, VP_GH_TOKEN_FILE: tokfile, VP_LAND_REEXEC: '1', VP_CALL_BUDGET: '105',
    }),
  });
  git('reset', '--hard', '-q', base);
  return (out.stdout || '') + (out.stderr || '');
}

// Case A: the landing honours a declared deletion and says which row it removed.
const a = land('declared', '204');
assert.match(a, /row 204 is removed from rounds\/NUMBERS.md, as the patch module declares/,
  'a landing with a declared deletion removes the row and says so: ' + a.trim().split('\n').slice(-3).join(' | '));

// Case B, the one that must not change: a landing with no declaration removes nothing.
const b = land('undeclared', '');
assert.ok(!/row 204 is removed/.test(b), 'a landing with no declaration removes no row: ' + b.trim().split('\n').slice(-2).join(' | '));

// Case C, the shape that failed on 12415: the module named the way a lane names it - relative to the repo - and the tool
// started from outside the repo with --repo-dir. A reader that opens the path from the working directory finds nothing there, the
// declaration reads as no declaration, and the merge restores the row the round was asked to remove.
const c = land('outside', '204', { relative: true, outside: true });
assert.match(c, /row 204 is removed from rounds\/NUMBERS.md, as the patch module declares/,
  'a module path is read against the repo, not the working directory: ' + c.trim().split('\n').slice(-3).join(' | '));

// Case D, the file itself: what the merge writes, read back. The print above is not evidence that the row went - 12415 and
// 12416 both printed the removal and both committed a ledger that still had the row, because the tip's line stayed in the body.
function merged(deletions) {
  const script = 'import sys; sys.path.insert(0, "scripts"); import land; '
    + 'land.merge_ledger_with_tip(".", 990200, "w4", "a probe", ' + JSON.stringify(deletions) + ')';
  const out = spawnSync('python3', ['-c', script], { cwd: work, encoding: 'utf8' });
  const text = (out.stdout || '') + (out.stderr || '');
  const ledger = fs.readFileSync(path.join(work, 'rounds', 'NUMBERS.md'), 'utf8');
  git('reset', '--hard', '-q', base);
  return { text, ledger };
}
const gone = merged(['204']);
assert.ok(!gone.ledger.includes('| 204 |'), 'the declared row is not in the ledger the merge writes:\n' + gone.ledger);
assert.ok(gone.ledger.includes('| 100 |'), 'and the rows it did not declare are still there:\n' + gone.ledger);
const kept = merged([]);
assert.ok(kept.ledger.includes('| 204 |'), 'an undeclared row is kept:\n' + kept.ledger);

console.log('PASS a declared ledger deletion lands, an undeclared one is restored and named');
