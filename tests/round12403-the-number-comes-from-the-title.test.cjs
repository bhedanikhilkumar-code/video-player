// GUARD-BUDGET: 5 s - measured 0.5 s in this box's own pool on 2026-12-26, plus margin.
// Round NUMBER (worker 4), from main and w2's 11934 repair: land.py took the round number from the first "Round N" in the
// message file, so a message whose opening sentence was about an earlier round - "Round 204 cleared the status line" - claimed
// 204, wrote a ledger row numbered 204, and then audited for 11936 and reported "NO ROW: 11936" after a merge that did carry a
// row. The number now comes from the title, and a title that disagrees with the message's opening line is refused.
//
// Both cases are driven through the real entry - scripts/land.py on a fixture repository - because the number is read on the path
// a landing actually takes, twice: before the gate and again inside the lock.
const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'roundnum-'));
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
git('config', 'user.name', 'round number test');
fs.writeFileSync(path.join(work, 'index.html'), '<!doctype html><title>t</title>\n');
fs.mkdirSync(path.join(work, 'scripts'), { recursive: true });
fs.mkdirSync(path.join(work, 'tests'), { recursive: true });
fs.mkdirSync(path.join(work, 'rounds'), { recursive: true });
fs.copyFileSync(path.join(root, 'scripts', 'land.py'), path.join(work, 'scripts', 'land.py'));
fs.writeFileSync(path.join(work, 'tests', 'a.test.cjs'), 'console.log("ok");\n');
fs.writeFileSync(path.join(work, 'rounds', 'NUMBERS.md'), '# ledger\n');
git('add', '-A');
git('commit', '-q', '-m', 'fixture');
git('branch', '-M', 'main');
git('push', '-q', '-u', 'origin', 'main');
git('fetch', '-q', 'origin');
const base = git('rev-parse', 'origin/main').trim();

const prep = path.join(dir, 'prep.sh');
fs.writeFileSync(prep, 'echo "base ' + base + '"\necho "files index.html"\n');

function land(label, titleText, messageText) {
  const title = path.join(dir, 'title-' + label + '.txt');
  const msg = path.join(dir, 'msg-' + label + '.txt');
  const body = path.join(dir, 'body-' + label + '.txt');
  fs.writeFileSync(title, titleText);
  fs.writeFileSync(msg, messageText);
  fs.writeFileSync(body, 'A probe.\n');
  const log = path.join(dir, 'calls-' + label + '.jsonl');
  const out = spawnSync('python3', ['scripts/land.py', '--branch', 'probe-' + label, '--lane', 'w4', '--base', base,
    '--message-file', msg, '--title-file', title, '--body-file', body,
    '--files', 'index.html', '--test', 'tests/a.test.cjs', '--prep', 'sh ' + prep, '--no-guards', '--no-watch'], {
    cwd: work, encoding: 'utf8',
    env: Object.assign({}, process.env, {
      VP_LAND_API_STUB: stub, VP_STUB_LOG: log, VP_GH_TOKEN_FILE: tokfile, VP_LAND_REEXEC: '1', VP_CALL_BUDGET: '105',
    }),
  });
  git('reset', '--hard', '-q', base);
  const calls = fs.existsSync(log)
    ? fs.readFileSync(log, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l))
    : [];
  return { text: (out.stdout || '') + (out.stderr || ''), status: out.status, calls };
}

// Case A, the one that broke: the title is this round's, the message opens on an earlier round's number.
const a = land('mismatch', 'Round 990123 (w4): a probe whose message opens on another round\n',
  'Round 204 cleared the status line.\n\nA probe.\n');
assert.notEqual(a.status, 0, 'a landing whose title and message disagree is refused: ' + a.text.trim().split('\n').slice(-2).join(' | '));
assert.match(a.text, /the title says round 990123 and the message file opens with round 204/,
  'and it names both numbers: ' + a.text.trim().split('\n').slice(-2).join(' | '));
assert.match(a.text, /Nothing is committed/, 'and says nothing was committed: ' + a.text.trim().split('\n').slice(-1).join(''));
const claimed = a.calls.filter((c) => c.body && JSON.stringify(c.body).includes('refs/claims/'));
assert.equal(claimed.length, 0, 'and it claims no number at all, so 204 is never taken: ' + JSON.stringify(claimed));

// Case B, the one where it ACCEPTS: title and message agree on this round's number.
const b = land('agree', 'Round 990123 (w4): a probe whose message starts on its own round\n',
  'Round 990123 (w4): a probe whose message starts on its own round\n\nA probe.\n');
assert.ok(!/the title says round .* and the message file opens with round/.test(b.text),
  'a landing whose title and message agree is not refused for it: ' + b.text.trim().split('\n').slice(-2).join(' | '));
assert.match(b.text, /round marker 'Round 990123 \(w4\)/,
  'and it takes the round its title names: ' + b.text.trim().split('\n').slice(0, 4).join(' | '));

console.log('PASS the round number comes from the title, and a message that opens on another round is refused');
