#!/usr/bin/env node
// GUARD-BUDGET: 30
// Round w13i (w13), from main and 14556's eighteen minutes: the retry path's lock wait is bounded.
//
// The first take of the lock may wait out a whole landing, because the round has not been proved yet and nothing else can
// proceed. The RETRY take cannot: the round is already proved, another lane is landing, and a lane that sits on a held
// lock starves the fleet. 14556 held nothing for eighteen minutes while the tip moved three times, and every lane queued
// behind it. So the retry passes its own ceiling (LOCK_RETRY_WAIT, 90 s) and, when it expires, says the round goes back to
// the queue.
//
// This drives land.acquire_lock against a stub API that always reports a holder, with the retry ceiling set to two seconds:
// the call must give up inside a few seconds, print the queue line, and stop with the sentence that names the holder.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const LAND = path.join(ROOT, 'scripts', 'land.py');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'retrylock-'));
const stub = path.join(dir, 'stub.py');
fs.writeFileSync(stub, [
  'import json, os, urllib.error',
  "SHA = 'a' * 40",
  'def api(method, path, body=None, tok=None, quiet=False):',
  "    if method == 'GET' and '/git/ref/locks/land' in path:",
  "        return {'object': {'sha': 'e' * 40, 'type': 'commit'}}",
  "    if method == 'GET' and '/commits/' in path:",
  "        return {'committer': {'date': '2026-12-18T00:00:00Z'}, 'commit': {'tree': {'sha': 'b' * 40}},",
  "                'message': 'land lock 2026-12-18T00:00:00Z by w9/99999 unit index.html pid 1 run x'}",
  "    if method == 'POST' and path.endswith('/git/refs'):",
  "        raise urllib.error.HTTPError(path, 422, 'Reference already exists', {}, None)",
  '    return {}',
  '',
].join('\n'));

// The landing builds its lock commit with `git commit-tree` over this worktree's tree and claims it with a push, so the
// fixture is a real repository whose origin already holds the lock: the push is rejected as a non-fast-forward, which is
// exactly how another lane holding it looks to the landing. No network and no stub needed.
const { execFileSync } = require('node:child_process');
const origin = path.join(dir, 'origin.git');
execFileSync('git', ['init', '--bare', '-q', origin], { cwd: dir });
execFileSync('git', ['init', '-q'], { cwd: dir });
execFileSync('git', ['config', 'user.email', 'g@example.invalid'], { cwd: dir });
execFileSync('git', ['config', 'user.name', 'g'], { cwd: dir });
fs.writeFileSync(path.join(dir, 'f.txt'), 'x\n');
execFileSync('git', ['add', '-A'], { cwd: dir });
execFileSync('git', ['commit', '-qm', 'base'], { cwd: dir });
execFileSync('git', ['remote', 'add', 'origin', origin], { cwd: dir });
execFileSync('git', ['push', '-q', 'origin', 'HEAD:refs/heads/main'], { cwd: dir });
execFileSync('git', ['push', '-q', 'origin', 'HEAD:refs/locks/land'], { cwd: dir });

const driver = `
import importlib.util, io, sys, time
spec = importlib.util.spec_from_file_location('land', sys.argv[1])
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)
out = io.StringIO()
real = sys.stdout
sys.stdout = out
started = time.monotonic()
code = 0
try:
    land.acquire_lock('tok', 'w13/14700', root='.', wait=2)
except SystemExit as e:
    code = e.code
finally:
    sys.stdout = real
print('ELAPSED %.1f' % (time.monotonic() - started))
print('CODE %s' % code)
print('SAID ' + out.getvalue())
`;

const run = spawnSync('python3', ['-c', driver, LAND], {
  cwd: dir,
  encoding: 'utf8',
  timeout: 120000,
  env: Object.assign({}, process.env, {
    // The claim itself is the real git push against the fixture's origin, which already holds the lock. The stub covers
    // the read-back that names the holder, so no call leaves the box.
    VP_LAND_API_STUB: stub,
    VP_STUB_LOG: path.join(dir, 'calls.jsonl'),
    VP_LOCK_RETRY_WAIT: '2',
    VP_LOCK_WAIT: '600',
  }),
});
const out = (run.stdout || '') + (run.stderr || '');
const elapsed = parseFloat((out.match(/ELAPSED ([\d.]+)/) || [])[1] || 'NaN');
const code = (out.match(/CODE (\d+)/) || [])[1];
const said = (out.match(/SAID ([\s\S]*)$/) || [])[1] || '';

assert.ok(!Number.isNaN(elapsed), 'the driver ran: ' + out.slice(-800));
assert.ok(elapsed < 30, 'the retry gives up at its own ceiling instead of waiting out a landing: it took ' + elapsed + ' s');
assert.equal(code, '5', 'and stops with the lock sentence, not a crash');
assert.match(said, /the retry could not take the landing lock within 2 s, so this round goes back to the queue/,
  'the landing says the round is back in the queue: ' + said.slice(-600));
assert.match(said, /nothing was committed for this attempt/);
assert.match(said, /ABORT: /, "and stops with a sentence, not a traceback: " + said.slice(0, 400));

// 5. The re-take belongs to the release: a landing that kept the lock it took for the first merge must not ask for it
//    again - 14562 waited ninety seconds for its own lock and then aborted naming itself as another lane.
const src = fs.readFileSync(path.join(ROOT, 'scripts', 'land.py'), 'utf8');
assert.match(src, /if _held_early:\s*\n\s*acquire_lock\(tok, args\.branch, root=root, wait=LOCK_RETRY_WAIT\)/,
  'the retry re-acquires only when it gave the lock back');
assert.match(src, /one acquisition, not two/,
  'and says so when it keeps the lock it already holds');

console.log('round w13i guard: the retry take of the lock is bounded by LOCK_RETRY_WAIT, and a round that cannot take it '
  + 'goes back to the queue in words a lane can act on');
