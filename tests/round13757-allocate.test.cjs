// Round 13757 (w4): a round that carries app code allocates its own version.
//
// From main, from the refs: tags ran v45.8 to v62.1 while refs/versions stopped at v45.7 on Dec 22, so the tag trail was carried
// by the prep's own write of package.json's version - the write that loses the version race. When that write was removed, 13737
// and 13752 landed carrying their base's version with no tag, no release and no package update. This drives the decision that
// replaces it: an app round with no version ref allocates one, a round a ref already names keeps it, and a round that carries no
// app code gets none. On the base there is no such decision at all, which is why the two rounds shipped untagged.
// GUARD-BUDGET: 60 s
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const land = path.join(root, 'scripts', 'land.py');

const probe = `
import importlib.util, io, json, sys
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(land)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
class Tee(object):
    def __init__(self, real):
        self.real = real
        self.buf = io.StringIO()
    def write(self, s):
        self.buf.write(s)
        self.real.write(s)
        return len(s)
    def flush(self):
        self.real.flush()
tee = Tee(sys.stdout)
sys.stdout = tee
r = {'has': hasattr(m, 'allocate_version_if_needed')}
if r['has']:
    CLAIMED = []
    def fake_claim(tok, root, number, lane, why=''):
        CLAIMED.append({'number': number, 'lane': lane, 'why': why})
        return '62.2.0'
    m.claim_version = fake_claim
    def call(number, files, claimed):
        CLAIMED[:] = []
        before = len(tee.buf.getvalue())
        out = m.allocate_version_if_needed('tok', '.', number, 'w4', files, claimed)
        return {'version': out[0], 'how': out[1], 'claims': list(CLAIMED), 'said': tee.buf.getvalue()[before:]}
    r['app'] = call(13760, ['index.html', 'rounds/NUMBERS.md'], None)
    r['named'] = call(13760, ['index.html'], '62.5.0')
    r['tooling'] = call(13761, ['scripts/land.py', 'tests/round1-x.test.cjs'], None)
    r['nonumber'] = call(None, ['index.html'], None)
    r['kinds'] = {f: m.carries_app_code([f]) for f in
                  ('index.html', 'app-1.abc123.js', 'package.json', 'scripts/bundles.manifest', 'scripts/land.py', 'tests/x.test.cjs')}
    # Round __ROUND__ (w4): the rule 13793 set is about a round's whole file list, so the pair has to be asked for as a pair.
    r['kinds']['package.json+index.html'] = m.carries_app_code(['package.json', 'index.html'])
print('PROBE' + json.dumps(r))
`;
const p = spawnSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 30000 });
const line = (p.stdout || '').split('\n').filter((l) => l.startsWith('PROBE')).pop();
assert.ok(line, 'the probe printed no result: ' + ((p.stdout || '') + (p.stderr || '')).slice(0, 900));
const r = JSON.parse(line.slice(5));

// A. An app round with no version ref: allocates one, and says so.
assert.equal(r.has, true, 'a round that carries app code has no way to allocate a version, which is how 13737 and 13752 shipped untagged');
assert.equal(r.app.how, 'allocated', 'an app round with no version ref did not allocate one: ' + JSON.stringify(r.app));
assert.equal(r.app.version, '62.2.0', 'the allocated version is not the one the claim returned: ' + JSON.stringify(r.app));
assert.equal(r.app.claims.length, 1, 'the allocation did not create exactly one claim: ' + JSON.stringify(r.app.claims));
assert.match(r.app.claims[0].why || '', /app code/, 'the claim does not say why it was made: ' + JSON.stringify(r.app.claims[0]));
assert.match(r.app.said || '', /allocated 62\.2\.0/, 'the landing does not say it allocated the version: ' + (r.app.said || ''));

// B. A round a version ref already names: kept, and no second claim - the accept case.
assert.equal(r.named.how, 'named', 'a named round was treated as unnamed: ' + JSON.stringify(r.named));
assert.equal(r.named.version, '62.5.0', 'a named round lost its version: ' + JSON.stringify(r.named));
assert.equal(r.named.claims.length, 0, 'a named round claimed a second version: ' + JSON.stringify(r.named.claims));

// C. A tooling round: no version, no claim.
assert.equal(r.tooling.how, 'none', 'a tooling round was given a version: ' + JSON.stringify(r.tooling));
assert.equal(r.tooling.version, null, 'a tooling round got a version: ' + JSON.stringify(r.tooling));
assert.equal(r.tooling.claims.length, 0, 'a tooling round created a version claim: ' + JSON.stringify(r.tooling.claims));

// D. App code but no round number: nothing to allocate against.
assert.equal(r.nonumber.how, 'none', 'an unnamed app round allocated a version: ' + JSON.stringify(r.nonumber));

// E. What counts as app code, on the real file names.
// Round __ROUND__ (w4), from main: 13793 changed this rule and left this list pinning the old one - package.json is where a version is
// WRITTEN, not evidence that there is something to release, so on its own it is not app code. A round whose only app-ish file was
// package.json took a number it then could not publish. What the guard asserts now is the rule, both ways round.
for (const f of ['index.html', 'app-1.abc123.js', 'scripts/bundles.manifest']) {
  assert.equal(r.kinds[f], true, 'a file that ships the app is not counted as app code: ' + f);
}
assert.equal(r.kinds['package.json'], false,
  'package.json alone is counted as app code, and a round that only writes a version takes a number it cannot publish');
assert.equal(r.kinds['package.json+index.html'], true,
  'a round that writes the version beside a file the player shows is not counted as app code');
for (const f of ['scripts/land.py', 'tests/x.test.cjs']) {
  assert.equal(r.kinds[f], false, 'a tooling file is counted as app code: ' + f);
}

// F. The wiring: the call site must hand the function a token it can obtain there. `tok` is a local of main() assigned later,
// and using it before that assignment is an UnboundLocalError on every landing - which is what the first launch of this round did.
const srcText = require('node:fs').readFileSync(land, 'utf8');
const site = srcText.split('\n').filter((l) => l.includes('allocate_version_if_needed(') && !l.includes('def '));
assert.equal(site.length, 1, 'the allocation has no single call site: ' + JSON.stringify(site));
assert.match(site[0], /allocate_version_if_needed\((token\(\)|[a-z_]+),/, 'the call site does not pass a token: ' + site[0]);
// Round w13r, from main: this used to refuse `tok` outright, because `tok` was assigned BELOW the old call site and using it
// there was an UnboundLocalError on every landing. Round w13v moved the call site below the lock, where `tok` is assigned -
// so the fact worth holding is the order, not the name: whatever local the call site passes must be assigned above it.
const lines = srcText.split('\n');
const siteLine = lines.findIndex((l) => l.includes('allocate_version_if_needed(') && !l.includes('def '));
assert.ok(siteLine > 0, 'the allocation has no call site: ' + siteLine);
const passed = (site[0].match(/allocate_version_if_needed\(([a-z_]+),/) || [])[1];
if (passed && passed !== 'token') {
  const assignedAt = lines.findIndex((l) => new RegExp('^\\s+' + passed + ' = ').test(l));
  assert.ok(assignedAt > 0 && assignedAt < siteLine,
    'the call site passes ' + passed + ', so ' + passed + ' has to be assigned above it (' + assignedAt + ' vs ' + siteLine + ')');
}

console.log('PASS an app round with no version ref allocates one and says so, a named round keeps its version and claims '
  + 'nothing, a tooling round gets none, and the app-code test reads the files that actually ship the app');
