// Round NUMBER (worker 4), from main and w2's 11934 (merge 01acee8c): that landing merged with no ledger row. The append that
// puts rounds/NUMBERS.md in the committed file list was unconditional, so a landing whose row was never written still carried the
// file - committing a clean file changes nothing, the worktree was clean afterwards, and the only trace was the audit's warning
// after the merge. w2 repaired it in 11935.
//
// This drives the real entry: scripts/land.py, on a fixture repository whose origin/main has no rounds/NUMBERS.md, so the write
// that reads the tip copy fails. The landing must refuse before the commit and say why; on the base it walked past and merged.
const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ledgerrow-'));
const tokfile = path.join(dir, 'tok');
fs.writeFileSync(tokfile, 'stub-token\n');

// A stub API that answers everything a landing asks before the ledger step, and records every call so the guard can say whether
// it got as far as a push.
const stub = path.join(dir, 'stub.py');
fs.writeFileSync(stub, [
  'import json, os',
  "SHA = 'a' * 40",
  "N = os.environ['VP_STUB_NUMBER']",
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

// The fixture: a bare origin whose main has no rounds/NUMBERS.md, and a work tree on it.
const origin = path.join(dir, 'origin.git');
const work = path.join(dir, 'work');
execFileSync('git', ['init', '--bare', '-q', origin]);
execFileSync('git', ['clone', '-q', origin, work]);
const git = (...a) => execFileSync('git', a, { cwd: work, encoding: 'utf8' });
git('config', 'user.email', 'test@example.invalid');
git('config', 'user.name', 'ledger test');
fs.writeFileSync(path.join(work, 'index.html'), '<!doctype html><title>t</title>\n');
fs.mkdirSync(path.join(work, 'scripts'), { recursive: true });
fs.mkdirSync(path.join(work, 'tests'), { recursive: true });
fs.copyFileSync(path.join(root, 'scripts', 'land.py'), path.join(work, 'scripts', 'land.py'));
fs.writeFileSync(path.join(work, 'tests', 'a.test.cjs'), 'console.log("ok");\n');
git('add', '-A');
git('commit', '-q', '-m', 'fixture');
git('branch', '-M', 'main');
git('push', '-q', '-u', 'origin', 'main');
git('fetch', '-q', 'origin');
const base = git('rev-parse', 'origin/main').trim();
// The write itself fails here: rounds/NUMBERS.md is a directory, so both the tip read and the write are refused by the
// filesystem. That is the shape 11934 had - a landing that carried on without a row - reached without stubbing land.py.


const number = 990001;
const msg = path.join(dir, 'msg.txt');
fs.writeFileSync(msg, 'Round ' + number + ' (w4): a fixture round that cannot record its row\n\nA fixture for the guard.\n');
const prep = path.join(dir, 'prep.sh');
// The prep is where 11934's row was lost: it resets the tree and the row has to go back on top. Here the tree it resets to
// cannot hold the row at all - rounds/NUMBERS.md is a directory - which is the shape the re-write has to refuse.
fs.writeFileSync(prep, 'rm -f rounds/NUMBERS.md && mkdir -p rounds/NUMBERS.md\necho "base ' + base + '"\necho "files index.html"\n');

// Case B, the one where it ACCEPTS: the same fixture with a prep that leaves rounds/NUMBERS.md a file. The landing must get
// past the ledger step with the row written and the ledger in its file list - a gate that refuses everything proves nothing.
const prepOk = path.join(dir, 'prep-ok.sh');
fs.writeFileSync(prepOk, 'echo "base ' + base + '"\necho "files index.html"\n');
const logOk = path.join(dir, 'calls-ok.jsonl');
const outOk = spawnSync('python3', ['scripts/land.py', '--branch', 'probe-ledger-ok', '--lane', 'w4', '--base', base,
  '--allow-taken-round', '--message-file', msg, '--title-file', msg, '--body-file', msg,
  '--files', 'index.html', '--test', 'tests/a.test.cjs', '--prep', 'sh ' + prepOk, '--no-guards', '--no-watch'], {
  cwd: work, encoding: 'utf8',
  env: Object.assign({}, process.env, {
    VP_LAND_API_STUB: stub, VP_STUB_LOG: logOk, VP_STUB_NUMBER: String(number),
    VP_GH_TOKEN_FILE: tokfile, VP_LAND_REEXEC: '1', VP_CALL_BUDGET: '105',
  }),
});
const textOk = (outOk.stdout || '') + (outOk.stderr || '');
assert.ok(!/could not be written into rounds\/NUMBERS\.md/.test(textOk),
  'a landing that CAN record its row is not refused: ' + textOk.trim().split('\n').slice(-2).join(' | '));
assert.match(textOk, /recorded round \d+ in rounds\/NUMBERS\.md/,
  'and the row is written: ' + textOk.trim().split('\n').slice(0, 3).join(' | '));
git('reset', '--hard', '-q', base);

const log = path.join(dir, 'calls.jsonl');
const out = spawnSync('python3', ['scripts/land.py', '--branch', 'probe-ledger-row', '--lane', 'w4', '--base', base,
  '--allow-taken-round', '--message-file', msg, '--title-file', msg, '--body-file', msg,
  '--files', 'index.html', '--test', 'tests/a.test.cjs', '--prep', 'sh ' + prep, '--no-guards', '--no-watch'], {
  cwd: work, encoding: 'utf8',
  env: Object.assign({}, process.env, {
    VP_LAND_API_STUB: stub, VP_STUB_LOG: log, VP_STUB_NUMBER: String(number),
    VP_GH_TOKEN_FILE: tokfile, VP_LAND_REEXEC: '1', VP_CALL_BUDGET: '105',
  }),
});
const text = (out.stdout || '') + (out.stderr || '');
const calls = fs.existsSync(log)
  ? fs.readFileSync(log, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l))
  : [];

assert.notEqual(out.status, 0, 'the landing refuses when it cannot write its ledger row: ' + text.trim().split('\n').slice(-3).join(' | '));
assert.match(text, /could not be written into rounds\/NUMBERS\.md/,
  'and says the row is what failed, in those words: ' + text.trim().split('\n').slice(-3).join(' | '));
assert.match(text, /nothing was committed/, 'and that nothing was committed: ' + text.trim().split('\n').slice(-2).join(' | '));
assert.match(text, /would merge without its row/, 'and names the hole it is refusing: ' + text.trim().split('\n').slice(-2).join(' | '));
// The lock is claimed over POST /git/refs too, so the round's branch is what the assertion looks for, not the endpoint.
const pushed = calls.filter((c) => c.body && JSON.stringify(c.body).includes('refs/heads/'));
assert.equal(pushed.length, 0, 'and it never pushed the round: ' + JSON.stringify(pushed));
const head = git('rev-parse', '--abbrev-ref', 'HEAD').trim();
assert.equal(head, 'main', 'the fixture tree is still where it was: ' + head);

console.log('PASS a landing that cannot write its ledger row refuses before the commit, and says why');
