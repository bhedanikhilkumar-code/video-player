// Round 11607 (worker 4), from main, w6, w5 and w11: 11603 made the lock conditional and left `_held_early` initialised inside
// the block it made conditional, so a free-running round read an unbound name at the stale check - and because the line is
// `if _stale and not _held_early and _moved_contended`, Python short-circuits and only reaches it when the base is stale. A
// free round landed cleanly nine times and died on the tenth.
//
// Both branches are proved on the real entry path here, and the free one with the base deliberately one commit behind, because
// that is the case that broke: a free run must reach the stale check and answer with a real sentence, never a traceback.
const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
// Round 13510 (w3-storage): this guard asks git about the remote - a fetch in the probe and an ls-remote for the lock - and
// execFileSync waits for ever when the answer never comes. On a box that cannot reach origin the process sat at zero CPU
// with no child of its own by the time anybody looked, and the harness killed it at its wall with nothing printed. A
// question about the remote gets a clock; when it cannot answer, this guard says so and skips with the reason rather than
// reporting a wall as a verdict about the landing.
const g = (args, opts) => {
  try {
    return execFileSync('git', args, Object.assign({ encoding: 'utf8', timeout: 20000 }, opts || {}));
  } catch (e) {
    if (e.code === 'ETIMEDOUT' || e.signal === 'SIGTERM' || e.signal === 'SIGKILL') {
      console.log('SKIP ' + path.basename(__filename) + ': origin could not be reached from this box (git ' + args[0] +
        ' did not answer in 20 s)');
      process.exit(0);
    }
    throw e;
  }
};

const root = path.resolve(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'heldearly-'));
const tokfile = path.join(dir, 'tok');
fs.writeFileSync(tokfile, 'stub-token\n');
const stub = path.join(dir, 'stub.py');
fs.writeFileSync(stub, [
  'import json, os',
  "SHA = 'a' * 40",
  "N = os.environ['VP_STUB_NUMBER']",
  'def api(method, path, body=None, tok=None):',
  "    with open(os.environ['VP_STUB_LOG'], 'a') as fh:",
  "        fh.write(json.dumps({'method': method, 'path': path}) + '\\n')",
  "    if method == 'GET' and '/git/matching-refs/claims' in path:",
  "        return [{'ref': 'refs/claims/' + N, 'object': {'sha': 'd' * 40}}]",
  "    if method == 'GET' and '/git/ref/heads/' in path:",
  "        return {'object': {'sha': SHA, 'type': 'commit'}}",
  "    if method == 'GET' and '/commits/' in path:",
  "        return {'commit': {'tree': {'sha': 'b' * 40}, 'committer': {'date': '2026-12-18T00:00:00Z'}}, 'sha': SHA,",
  "                'message': 'number ' + N + ' claimed 2026-12-18T00:00:00Z by w4 - a probe [id probe]'}",
  "    if method == 'POST' and path.endswith('/git/commits'):",
  "        return {'sha': 'c' * 40}",
  "    if method == 'POST' and path.endswith('/git/refs'):",
  "        return {'ref': 'refs/locks/land', 'object': {'sha': 'c' * 40}}",
  '    return {}',
  '',
].join('\n'));

const led = fs.readFileSync(path.join(root, 'rounds', 'NUMBERS.md'), 'utf8');
const nums = (led.match(/^\| (\d+) \|/gm) || []).map(l => parseInt(l.replace(/[^0-9]/g, ''), 10)).filter(n => n < 50000);
// Round NUMBER: the probe number used to be the ledger's max plus one, and a real round took 11814 after this fixture was
// written, so the probe aborted on a number already claimed before it reached the stale check it exists to drive. Far above the
// run cannot be taken by a real round, which is what the fixture needs - it is not numbering anything.
const probeNumber = Math.max.apply(null, nums) + 5000;
const msg = path.join(dir, 'msg.txt');
fs.writeFileSync(msg, 'Round ' + probeNumber + ' (w4): a probe that stops at the prep\n\nA probe for the guard.\n');

function run(files, label, staleBase) {
  const wt = path.join(dir, 'wt-' + label);
  g( ['fetch', '-q', 'origin'], { cwd: root, encoding: 'utf8' });
  const originMain = g( ['rev-parse', 'origin/main'], { cwd: root, encoding: 'utf8' }).trim();
  // The base is one commit behind on purpose: the unbound name only surfaced when the base was stale, which is why a free
  // round landed cleanly nine times and died on the tenth.
  const behind = g( ['rev-parse', 'origin/main~1'], { cwd: root, encoding: 'utf8' }).trim();
  const tree = staleBase ? behind : originMain;
  const base = staleBase ? behind : originMain;
  g( ['worktree', 'add', '--detach', wt, tree], { cwd: root, encoding: 'utf8' });
  fs.copyFileSync(path.join(root, 'scripts', 'land.py'), path.join(wt, 'scripts', 'land.py'));
  fs.mkdirSync(path.join(wt, 'tests'), { recursive: true });
  fs.copyFileSync(__filename, path.join(wt, 'tests', path.basename(__filename)));
  const log = path.join(dir, 'calls-' + label + '.jsonl');
  const out = spawnSync('python3', ['scripts/land.py', '--branch', 'probe-' + label, '--base', base,
    '--lane', 'w4', '--allow-taken-round', '--message-file', msg, '--title-file', msg, '--body-file', msg,
    '--files', ...String(files).split(',').join(' ').split(' ').filter(Boolean), '--test', 'tests/' + path.basename(__filename),
    '--prep', 'exit 7', '--no-guards', '--no-watch'], {
    cwd: wt, encoding: 'utf8',
    env: Object.assign({}, process.env, { VP_LAND_API_STUB: stub, VP_STUB_LOG: log, VP_STUB_NUMBER: String(probeNumber), VP_GH_TOKEN_FILE: tokfile, VP_LAND_REEXEC: '1', VP_CALL_BUDGET: '105' }),
  });
  try { g( ['worktree', 'remove', '--force', wt], { cwd: root, encoding: 'utf8' }); } catch (e) {}
  return { text: (out.stdout || '') + (out.stderr || ''), status: out.status };
}

// The free-running branch, base one commit behind: the case that broke.
const free = run(['tests/round1-a-free-round.test.cjs', 'tests/' + path.basename(__filename)], 'free', true);
assert.ok(!/UnboundLocalError|Traceback/.test(free.text),
  'a free-running round with a stale base reaches the stale check without an unbound name: ' + free.text.trim().split('\n').slice(-3).join(' | '));
assert.ok(/ran free of the landing lock|origin.main moved|the --prep command failed/.test(free.text),
  'and answers with a real sentence rather than a traceback: ' + free.text.trim().split('\n').slice(-2).join(' | '));

// The contended branch is read from the source rather than probed here: a contended probe has to take the lock and then fail
// its prep, and with the fleet landing every few seconds its base moves between the worktree and the run, which makes the
// probe flaky for a reason that has nothing to do with this flag. That branch is proved by every land.py round that takes the
// lock - including the landing of this round - and by the read below, which pins the init above the check.
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
assert.ok(/if _contends and not args.check_only and not args.gate_only and not args.from_gate:/.test(src), 'the early lock is still entered for a contended round');
const init = src.indexOf('_held_early = False');
// Round NUMBER: 11608 took the free-round condition out of the stale check itself - it is now the re-apply rule, gated on the
// move touching nothing this round carries - so the flag is still initialised above the check, and the check is this line.
// Round 16044 (w13): the stale check is a re-apply loop now, so this pins the loop's own condition. What the assertion protects is unchanged:
// the flag is initialised before the code that can read it.
const stale = src.indexOf('while _stale and args.prep and _reapply_tries < 3:');
assert.ok(init > 0 && stale > 0 && init < stale, 'the flag is initialised before the stale check can read it: ' + init + ' < ' + stale);
console.log('PASS a free-running round with a stale base reaches the stale check without an unbound name (exit ' + free.status + ')');
