// Round 13656 (w4): a refusal that no branch handled becomes a sentence instead of a stack.
//
// Four 403s have escaped the tool: acquire_lock at 3232 (fixed by 13634), another at 3295 (w11), one after the sample with no
// handler (w20), and one on the number claim itself (w4, 17:58:01 - a bare urllib traceback and no number claimed). Sweeping the
// call sites cannot find the missing ones, because there is no call site to find; the entry point has to catch the class.
//
// VP_LAND_REEXEC=1 is what a landing sets: without it the CLI re-execs into main's copy of land.py and the tree under
// test never runs, which is exactly the mistake this guard made on its first try.
// This drives the real CLI entry - `land.py --number` - against a stub that refuses, and asserts what a lane reads: exit 3, the
// status, the endpoint and the clock time, and no traceback anywhere in the output.
// The cases that must ACCEPT: a 403 that is not the budget must not be reported as a wait (it needs a different action), a 422
// must be named as a 422, and a run that is refused nothing must print no refusal at all.
// GUARD-BUDGET: 60 s
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const land = path.join(root, 'scripts', 'land.py');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'toplevel-'));

// A stub whose api() refuses the way the real one does, with headers the sentence has to read.
const stubFor = (name, code, remaining, resetIn) => {
  const p = path.join(tmp, name + '.py');
  fs.writeFileSync(p, [
    'import email.message, time, urllib.error',
    'def _heads(**kw):',
    '    h = email.message.Message()',
    '    for k, v in kw.items():',
    '        h[k.replace("_", "-")] = str(v)',
    '    return h',
    'def api(method, path, body=None, tok=None, quiet=False):',
    '    if ' + remaining + ' is None:',
    '        h = _heads(x_ratelimit_limit=5000)',
    '    else:',
    '        h = _heads(x_ratelimit_limit=5000, x_ratelimit_remaining=' + remaining + ',',
    '                   x_ratelimit_reset=int(time.time()) + ' + resetIn + ')',
    '    raise urllib.error.HTTPError("https://api.github.com" + path, ' + code + ', "refused", h, None)',
  ].join('\n'));
  return p;
};

// The output goes to a file rather than a pipe: land.py leaves a child holding stdout open, and a piped spawnSync then reports
// ETIMEDOUT with nothing captured even though the landing finished - which is what this guard did on its second try.
let seq = 0;
const run = (stub, args, extraEnv) => {
  const env = Object.assign({}, process.env, { VP_CALL_BUDGET: '900', VP_LAND_API_STUB: stub, VP_LAND_REEXEC: '1' }, extraEnv || {});
  const out = path.join(tmp, 'out' + (++seq) + '.txt');
  const cmd = 'python3 ' + JSON.stringify(land) + ' ' + args.map((a) => JSON.stringify(a)).join(' ') + ' > ' + JSON.stringify(out) + ' 2>&1';
  // No spawnSync timeout: on this box it fires at once (the child is killed with SIGTERM 136 ms in and the run looks like a
  // crash), so the guard's own budget is the only limit and the outer harness enforces it.
  const r = spawnSync('sh', ['-c', cmd], { cwd: root, env });
  return { code: r.status, out: fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : '', raw: r };
};

const claimArgs = ['--number', '--lane', 'w4', '--why', 'a guard is driving the entry point'];
const clockOf = (resetIn) => {
  const t = new Date(Date.now() + resetIn * 1000);
  return t.toTimeString().slice(0, 5);   // budget_clock prints HH:MM
};

// 1. A spent budget at the top: exit 3, the sentence names the status, the endpoint and the clock time, and there is no stack.
{
  const stub = stubFor('spent', 403, 0, 900);
  const r = run(stub, claimArgs);
  assert.equal(r.code, 3, 'a refused landing did not exit 3 (got ' + r.code + '): ' + r.out.slice(-600));
  assert.doesNotMatch(r.out, /Traceback \(most recent call last\)/, 'a refusal still printed a traceback: ' + r.out.slice(-600));
  assert.match(r.out, /HTTP 403/, 'the sentence does not name the status: ' + r.out.slice(-600));
  assert.match(r.out, /on \/(repos|rate_limit|user|git|)[^\s]*/, 'the sentence does not name the endpoint: ' + r.out.slice(-600));
  assert.match(r.out, /budget is spent/i, 'the sentence does not say the budget is spent: ' + r.out.slice(-600));
  assert.ok(r.out.includes(clockOf(900)),
    'the sentence does not carry the reset clock time ' + clockOf(900) + ': ' + r.out.slice(-600));
}

// 2. ACCEPT: a 403 that is not the budget must not be described as a wait - it is the token or the request.
{
  const stub = stubFor('auth', 403, 4900, 900);
  const r = run(stub, claimArgs);
  assert.equal(r.code, 3, 'an authorization refusal did not exit 3: ' + r.out.slice(-600));
  assert.doesNotMatch(r.out, /budget is spent/i, 'an authorization refusal was reported as the budget: ' + r.out.slice(-600));
  assert.match(r.out, /not the budget/i, 'the sentence does not say it is not the budget: ' + r.out.slice(-600));
  assert.doesNotMatch(r.out, /Traceback \(most recent call last\)/, 'an authorization refusal printed a traceback: ' + r.out.slice(-600));
}

// 3. ACCEPT: a different status is named as itself, not folded into the rate limit.
{
  const stub = stubFor('unprocessable', 422, 4900, 900);
  const r = run(stub, claimArgs);
  assert.equal(r.code, 3, 'a 422 did not exit 3: ' + r.out.slice(-600));
  assert.match(r.out, /HTTP 422/, 'the sentence does not name the status it got: ' + r.out.slice(-600));
  assert.doesNotMatch(r.out, /budget is spent/i, 'a 422 was reported as a spent budget: ' + r.out.slice(-600));
}

// 4. ACCEPT: a run that nothing refused prints no refusal sentence at all.
{
  const r = run(stubFor('spent', 403, 0, 900), ['--help']);
  assert.equal(r.code, 0, '--help did not exit 0: ' + r.out.slice(-400));
  assert.doesNotMatch(r.out, /refused this landing/, 'a normal run printed a refusal: ' + r.out.slice(-400));
}

console.log('PASS a refusal no branch handled becomes a sentence with its status, endpoint and clock time, and nothing else changes');
