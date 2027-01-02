// Round 11618 (worker 4), from main and w5: every app round takes the landing lock whatever bundle it touches, so the app's
// five bundles land one at a time. Measured on the real relink: two rounds that relink app-1 and app-5 write different files and
// different lines of index.html, and git merges both - so the unit that has to be exclusive is the bundle, not the page.
//
// Both branches are driven through the real acquire path with a stub api that refuses the create and reports a holder:
//   different units -> the lane carries on without the lock, and never releases one it does not hold
//   the same unit   -> it waits, which is the behaviour that must not have been weakened
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'unitlock-'));
const stub = path.join(dir, 'stub.py');
fs.writeFileSync(stub, [
  'import json, os, urllib.error',
  "SHA = 'a' * 40",
  "HOLDER = os.environ.get('VP_STUB_HOLDER_UNITS', 'app-5')",
  'def api(method, path, body=None, tok=None):',
  "    with open(os.environ['VP_STUB_LOG'], 'a') as fh:",
  "        fh.write(json.dumps({'method': method, 'path': path, 'body': body}) + '\\n')",
  "    if method == 'GET' and '/git/ref/heads/' in path:",
  "        return {'object': {'sha': SHA, 'type': 'commit'}}",
  "    if method == 'GET' and '/git/ref/locks/land' in path:",
  "        return {'object': {'sha': 'e' * 40, 'type': 'commit'}}",
  "    if method == 'GET' and '/commits/' in path:",
  "        return {'committer': {'date': '2026-12-18T00:00:00Z'}, 'commit': {'tree': {'sha': 'b' * 40}},",
  "                'message': 'land lock 2026-12-18T00:00:00Z by round-other unit ' + HOLDER}",
  "    if method == 'POST' and path.endswith('/git/commits'):",
  "        return {'sha': 'c' * 40}",
  "    if method == 'POST' and path.endswith('/git/refs'):",
  "        raise urllib.error.HTTPError(path, 422, 'Reference already exists', {}, None)",
  '    return {}',
  '',
].join('\n'));

function acquire(units, holderUnits, label) {
  const log = path.join(dir, 'calls-' + label + '.jsonl');
  const run = path.join(dir, 'run-' + label + '.py');
  fs.writeFileSync(run, `
import importlib.util, json, sys
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
units = set(sys.argv[1].split(',')) if sys.argv[1] else set()
try:
    out = m.acquire_lock('stub-token', 'round-this-lane', root='.', units=units)
    print(json.dumps({'returned': out is None, 'sha': out}))
except SystemExit as e:
    print(json.dumps({'exit': e.code}))
except Exception as e:
    print(json.dumps({'error': type(e).__name__ + ': ' + str(e)}))
`);
  const out = JSON.parse(execFileSync('python3', [run, units], { cwd: root, encoding: 'utf8',
    env: Object.assign({}, process.env, { VP_LAND_REEXEC: '1', VP_LAND_API_STUB: stub, VP_STUB_LOG: log, VP_STUB_HOLDER_UNITS: holderUnits, VP_CALL_BUDGET: '20' }) }).trim().split('\n').pop());
  const calls = fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse) : [];
  return { out, calls };
}

// A round on app-1 finds the lock held on app-5: different units, so it carries on without it.
const apart = acquire('app-1', 'app-5', 'apart');
assert.ok(!apart.out.error, 'the different-unit path runs clean: ' + JSON.stringify(apart.out));
assert.equal(apart.out.returned, true, 'a round on another bundle carries on instead of waiting: ' + JSON.stringify(apart.out));
assert.equal(apart.calls.some(c => c.method === 'DELETE'), false, 'and it does not delete a lock it never held');

// A round on app-5 finds the lock held on app-5: same unit, so it must not carry on.
const same = acquire('app-5', 'app-5', 'same');
assert.ok(!same.out.error, 'the same-unit path runs clean: ' + JSON.stringify(same.out));
assert.notEqual(same.out.returned, true, 'a round on the same bundle does not carry on beside the holder: ' + JSON.stringify(same.out));
assert.ok(same.out.exit === 2 || same.out.exit === 5 || same.out.returned === false, 'it stops with the wait-it-could-not-get sentence instead: ' + JSON.stringify(same.out));

// The page proper and the landing script exclude everything, whatever the holder's unit.
const page = acquire('page', 'app-5', 'page');
assert.notEqual(page.out.returned, true, 'a round that edits the page beyond its script line never runs beside a bundle round');
const tooling = acquire('tooling', 'app-1', 'tooling');
assert.notEqual(tooling.out.returned, true, 'and neither does a round that edits the landing script');

const file = path.join(dir, 'units.py');
fs.writeFileSync(file, `
import importlib.util, json
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
print(json.dumps({
  'relink1': sorted(m.round_units(['app-1.d595c75ffd.js', 'index.html', 'tests/x.cjs'])),
  'relink5': sorted(m.round_units(['app-5.f58acf5dac.js', 'index.html'])),
  'page': sorted(m.round_units(['index.html'], page=True)),
  'tooling': sorted(m.round_units(['scripts/land.py', 'tests/x.cjs'])),
  'disjoint': m.units_disjoint({'app-1'}, {'app-5'}),
  'overlap': m.units_disjoint({'app-1'}, {'app-1'}),
}))
`);
const u = JSON.parse(execFileSync('python3', [file], { cwd: root, encoding: 'utf8', env: Object.assign({}, process.env, { VP_LAND_REEXEC: '1' }) }).trim().split('\n').pop());
assert.deepEqual(u.relink1, ['app-1'], 'a relink round contends on its own bundle only, not on the page it writes one line of');
assert.deepEqual(u.relink5, ['app-5'], 'and another bundle is a different unit');
assert.deepEqual(u.page, ['page'], 'a page round contends on the page');
assert.deepEqual(u.tooling, ['tooling'], 'and a landing-script round contends on the tooling');
assert.equal(u.disjoint, true, 'two different bundles are disjoint');
assert.equal(u.overlap, false, 'the same bundle is not');

const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
assert.ok(/def round_units\(files, page=False\)/.test(src), 'the unit decision is one function');
assert.ok(/if units_disjoint\(units, _held_units\):/.test(src), 'and the acquire asks it before waiting');
// Round N (worker 4), from main: the release is registered inside the take, so the question this asks - does a lane that
// never took the lock register one - is answered by where the registration sits relative to the disjoint return.
// Round 13444: same repair as 11508 - the take is found by the function that takes it. A phrase search from the top of the
// file finds a comment that mentions the sentence, and the 900-character window then measures the wrong distance.
const fn18 = src.indexOf('\ndef acquire_lock(');
const fn18End = fn18 < 0 ? -1 : src.indexOf('\ndef ', fn18 + 1);
const acquire18 = fn18 < 0 ? '' : src.slice(fn18, fn18End < 0 ? src.length : fn18End);
const take18 = acquire18.search(/print\('land: took the landing lock/);
const _m18 = acquire18.match(/atexit\.register\(release_lock(?:_phased)?, tok\)/);
// Round w13u: the registration's offset was added to the take's as well, so the take was counted twice and a registration
// that sits inside the take - which is where 11940 put it - read as if it came 5.7 kB later, after the disjoint return. The
// assertion failed on the fact it was written to prove. One offset, measured from the function both offsets are in.
const reg18 = fn18 > 0 && take18 > 0 && _m18 ? fn18 + _m18.index : -1;
const disjoint18 = src.indexOf('if units_disjoint(units, _held_units):');
assert.ok(fn18 > 0 && take18 > 0 && reg18 > fn18 + take18, 'the release is registered in the take itself');
assert.ok(disjoint18 > reg18, 'and a lane that did not take the lock registers nothing: the disjoint return comes after it');
console.log('PASS two bundles land side by side and the same bundle still waits (' + u.relink1 + ' vs ' + u.relink5 + ')');
