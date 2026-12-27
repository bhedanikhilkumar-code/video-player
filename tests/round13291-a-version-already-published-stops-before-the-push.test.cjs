// Round 13291 (w19): a landing refuses a version that is already published BEFORE it pushes, not after it merges.
//
// 13248 merged at 12:01 and then aborted with "the tag v46.8 is already on origin, so this merge cannot publish it - a
// published version is never cut twice". The merge was on main and the landing said ABORT, so the lane could not tell a
// landed round from a lost one. The collision is knowable one GET earlier, and main's three conditions are what this
// pins: refuse before the push; leave the tree intact and say to re-derive from the new base, because another lane
// landing first is normal traffic; and refuse a patch-level version too, since the patch is pinned at 0 and a 45.8.1 can
// never be tagged at all.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const file = path.join(os.tmpdir(), 'versionfree-' + process.pid + '.py');
fs.writeFileSync(file, `
import contextlib, io, json, os, tempfile, urllib.error
import importlib.util
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

HEADERS = {'x-ratelimit-remaining': '4700'}
out = {}

def attempt(fn):
    try:
        return fn()
    except Exception as e:
        return {'error': type(e).__name__ + ': ' + str(e)[:200]}

def tree_with(version):
    d = tempfile.mkdtemp()
    with open(os.path.join(d, 'package.json'), 'w') as fh:
        fh.write(json.dumps({'name': 'x', 'version': version}))
    return d

def run(version, code):
    calls = []
    def fake_api(method, p, body=None, tok=None, quiet=False):
        calls.append({'method': method, 'path': p, 'quiet': quiet})
        if code and code >= 400:
            raise urllib.error.HTTPError('https://api.github.com/x', code, 'x', HEADERS, io.BytesIO(b'{"message":"x"}'))
        return {'ref': 'refs/tags/v46.8', 'object': {'sha': 'a' * 40}}
    m.api = fake_api
    stopped = {}
    def fake_stop(c, why, extra=None):
        stopped['code'] = c
        stopped['why'] = why
        raise RuntimeError('stopped')
    m.stop = fake_stop
    buf = io.StringIO()
    got = None
    with contextlib.redirect_stdout(buf):
        try:
            got = m.check_version_free('t', tree_with(version), ['package.json'])
        except RuntimeError:
            pass
    return {'stopped': stopped, 'tag': got, 'calls': calls,
            'lines': [l for l in buf.getvalue().splitlines() if l.strip()]}

out['taken'] = attempt(lambda: run('46.8.0', 200))
out['free'] = attempt(lambda: run('46.9.0', 404))
out['patch'] = attempt(lambda: run('46.8.1', 200))
out['shape'] = attempt(lambda: run('46.8', 200))
out['unreadable'] = attempt(lambda: run('46.9.0', 403))
print(json.dumps(out))
`);
const raw = execFileSync('python3', [file], { cwd: root, encoding: 'utf8', env: Object.assign({}, process.env, { VP_LAND_REEXEC: '1' }) });
const out = JSON.parse(raw.split('\n').filter((l) => l.startsWith('{')).pop());

const taken = out.taken;
assert.ok(!taken.error, 'the landing has a version check it runs before the push: ' + (taken.error || ''));
assert.equal(taken.stopped.code, 7, 'a version already published stops the landing: ' + JSON.stringify(taken.stopped));
assert.match(taken.stopped.why || '', /46\.8\.0/, 'naming the version this round carries: ' + JSON.stringify(taken.stopped.why));
assert.match(taken.stopped.why || '', /v46\.8/, 'and the tag that is already on origin: ' + JSON.stringify(taken.stopped.why));
assert.match(taken.stopped.why || '', /nothing has been pushed or merged/, 'and saying nothing was pushed: ' + JSON.stringify(taken.stopped.why));
assert.match(taken.stopped.why || '', /tree is untouched/, 'and that the tree is intact: ' + JSON.stringify(taken.stopped.why));
assert.match(taken.stopped.why || '', /re-derive from the new base/, 'and what to do about it, because another lane landing first is normal traffic: ' + JSON.stringify(taken.stopped.why));
assert.equal(taken.calls.length, 1, 'it costs one call: ' + JSON.stringify(taken.calls));
assert.ok(/\/git\/ref\/tags\/v46\.8$/.test(taken.calls[0].path || ''), 'the tag read: ' + JSON.stringify(taken.calls));
assert.equal(taken.calls[0].quiet, true, 'and the probe is quiet, so a missing tag is not printed as a refusal: ' + JSON.stringify(taken.calls));

const free = out.free;
assert.ok(!free.error, 'the free-version case runs: ' + (free.error || ''));
assert.deepEqual(free.stopped, {}, 'a version nobody has published does not stop the landing: ' + JSON.stringify(free.stopped));
assert.equal(free.tag, 'v46.9', 'it returns the tag the round will publish: ' + JSON.stringify(free.tag));

const patch = out.patch;
assert.ok(!patch.error, 'the patch-level case runs: ' + (patch.error || ''));
assert.equal(patch.stopped.code, 7, 'a patch-level version stops the landing too: ' + JSON.stringify(patch.stopped));
assert.match(patch.stopped.why || '', /patch is pinned at 0/, 'because the patch is pinned at 0: ' + JSON.stringify(patch.stopped.why));
assert.match(patch.stopped.why || '', /46\.8\.1/, 'and it names the version it refused: ' + JSON.stringify(patch.stopped.why));

const shape = out.shape;
assert.ok(!shape.error, 'the shape case runs: ' + (shape.error || ''));
assert.equal(shape.stopped.code, 7, 'a version that is not tenth-step stops the landing: ' + JSON.stringify(shape.stopped));
assert.match(shape.stopped.why || '', /not a tenth-step version/, 'saying which shape it wanted: ' + JSON.stringify(shape.stopped.why));

const unreadable = out.unreadable;
assert.ok(!unreadable.error, 'the unreadable case runs: ' + (unreadable.error || ''));
assert.equal(unreadable.stopped.code, 7, 'a tag that cannot be read stops the landing rather than guessing: ' + JSON.stringify(unreadable.stopped));
assert.match(unreadable.stopped.why || '', /403/, 'naming the code: ' + JSON.stringify(unreadable.stopped.why));


// The call site. Every drivable path through main() writes this round's row into rounds/NUMBERS.md before it reaches the
// merge, so a guard that drove the landing to the check would leave the ledger modified when it passed - a guard must not
// mutate the tree it runs in. What is asserted here instead is the order the landing is written in: the check sits inside
// the lock, after the lock is taken and before the push, which is the condition main asked for.
const source = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
// Round 13549 (w4): the lock is taken early now - the anchor was renamed to _early and the order the claim is about is unchanged:
// the lock, then the version check, then the push.
const atLock = source.indexOf("_early = acquire_lock(");
const atCheck = source.lastIndexOf("check_version_free(tok, root, args.files)");
const atPush = source.indexOf("api('POST', '/repos/%s/git/refs' % REPO, {'ref': 'refs/heads/' + args.branch");
assert.ok(atLock > 0 && atCheck > 0 && atPush > 0,
  'the landing takes the lock, checks the version and pushes the branch, in that order in the file: ' + JSON.stringify([atLock, atCheck, atPush]));
assert.ok(atLock < atCheck, 'the version is checked with the lock ours: ' + JSON.stringify([atLock, atCheck]));
assert.ok(atCheck < atPush, 'and before the push, so the merge is never on origin while the lane cannot tell landed from lost: ' + JSON.stringify([atCheck, atPush]));
assert.equal(source.split('check_version_free(').length - 1, 2, 'one definition and one call site, not a second path that skips it');

// A round that declares no version is not refused at all - the accepting half 13310 made true, and the half this guard
// asserted the opposite of while the check was unconditional.
const none = execFileSync('python3', ['-c', [
  'import sys, json, tempfile, os',
  'sys.path.insert(0, ' + JSON.stringify(path.join(root, 'scripts')) + ')',
  'import land',
  'calls = []',
  'def api(method, path, body=None, tok=None, quiet=False):',
  '    calls.append(path)',
  '    return {}',
  'land.api = api',
  'd = tempfile.mkdtemp()',
  "open(os.path.join(d, 'package.json'), 'w').write(json.dumps({'version': '46.8.0'}))",
  "got = land.check_version_free('t', d, [])",
  "print(json.dumps({'tag': got, 'calls': calls}))",
].join('\n')], { encoding: 'utf8' });
const noneOut = JSON.parse(none.trim().split('\n').pop());
assert.equal(noneOut.tag, null, 'a round that declares no version publishes no tag: ' + none);
assert.deepEqual(noneOut.calls, [], 'and the check does not read the tag at all: ' + none);

console.log('PASS a landing refuses a version that is already published before it pushes, and says to re-derive from the new base');
