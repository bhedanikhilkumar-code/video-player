// GUARD-BUDGET: 15 s - one python driver over fake tag and claim sets, no network.
//
// Round 12919 (w4): the version rides on the round's claim, and a version once claimed is never handed out again.
//
// w10 had to ask main which version to cut. Two lanes picking the same version is the only irreversible mistake in this
// pipeline, so the properties are the guard: the next version comes from the tags on origin and from the version claims and
// never from package.json; a version whose round was abandoned is still spent; the scheme carries at 9; and a version whose
// tag already exists refuses the claim rather than letting a lane cut over it.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(ROOT, 'scripts', 'land.py');

const DRIVER = `
import importlib.util, json

LAND = ${JSON.stringify(LAND)}
spec = importlib.util.spec_from_file_location('land', LAND)
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)
out = {}
out['has_helpers'] = all(hasattr(land, n) for n in ('version_key', 'bump_version', 'next_version', 'claim_version'))
if out['has_helpers']:
    out['bump'] = [land.bump_version('v36.1'), land.bump_version('v36.9'), land.bump_version('v9.9'), land.bump_version('v36.0')]
    out['keys'] = [list(land.version_key(v)) if land.version_key(v) else None for v in ('v36.2', '36.2', 'nonsense')]

    # a fake origin: the tags, and the claims a lane has already made
    def drive(tags, claims, in_file=None):
        land.tags_on_origin = lambda root: set(tags)
        land.versions_claimed = lambda tok: set(claims)
        # Round 16928 (w4): the third input next_version takes - the version the base already carries - read from origin/main in
        # the tree the guard runs in. Left real, the fixture measured this repo's 564.3.0 rather than the tags it staged.
        land.package_version_key_at = lambda root, ref: in_file
        return land.next_version('.', None)

    out['from_tags_only'] = drive({'v36.1', 'v35.9'}, set())
    out['abandoned_still_spent'] = drive({'v36.1'}, {'v36.2'})
    out['tags_beat_claims'] = drive({'v36.1', 'v36.5'}, {'v36.2'})
    out['carries_at_nine'] = drive({'v36.9'}, set())
    out['empty_starts_the_ledger'] = drive(set(), set())
    # and the base's own version is the third source: a tree carrying v36.3 is bumped past even with no tags and no claims
    out['from_the_base_file'] = drive(set(), set(), 'v36.3')

    # the refusal: a version whose tag exists is not handed out
    land.tags_on_origin = lambda root: {'v36.2'}
    land.versions_claimed = lambda tok: set()
    # Round 17269 (w29): claim_version now asks next_version for the versions it has already been refused
    # (extra=<set>, round 17008), so a stub taking only (root, tok) turns this guard red on a tree where nothing is
    # wrong. The stub answers the same version it always did; it just accepts the third input.
    land.next_version = lambda root, tok, **kw: 'v36.2'
    import io as _io, sys as _sys
    _buf = _io.StringIO()
    _old = _sys.stdout
    _sys.stdout = _buf
    try:
        land.claim_version(None, '.', '12999', 'w4')
        out['refusal'] = 'NO REFUSAL'
    except SystemExit as e:
        out['refusal'] = 'code %s: %s' % (e.code, _buf.getvalue().strip())
    finally:
        _sys.stdout = _old

print('RESULT ' + json.dumps(out))
`;
const run = spawnSync('python3', ['-c', DRIVER], {
  cwd: ROOT, encoding: 'utf8', timeout: 60000,
  env: Object.assign({}, process.env, { PYTHONDONTWRITEBYTECODE: '1' }),
});
const said = String(run.stdout || '') + String(run.stderr || '');
const line = said.split('\n').filter((l) => l.startsWith('RESULT ')).pop();
assert.ok(line, 'the driver should answer: ' + said.slice(-700));
const r = JSON.parse(line.slice('RESULT '.length));

assert.equal(r.has_helpers, true, 'version_key, bump_version, next_version and claim_version exist, so the allocation is drivable');

// w10's scheme: minor runs 0-9, then the major goes up
assert.deepEqual(r.bump, ['v36.2', 'v37.0', 'v10.0', 'v36.1'], 'the version carries at 9 and not at 0: ' + JSON.stringify(r.bump));
assert.deepEqual(r.keys, [[36, 2], [36, 2], null], 'a tag and a bare number are the same version, and nonsense is not one: ' + JSON.stringify(r.keys));

// the ledger: tags and claims together, and a claimed version is never reissued
assert.equal(r.from_tags_only, 'v36.2', 'the next version comes from the tags on origin: ' + r.from_tags_only);
assert.equal(r.abandoned_still_spent, 'v36.3', 'a version claimed by an abandoned round is still spent: ' + r.abandoned_still_spent);
assert.equal(r.tags_beat_claims, 'v36.6', 'the higher of the two wins, whichever it came from: ' + r.tags_beat_claims);
assert.equal(r.from_the_base_file, 'v36.4',
  'a base carrying v36.3 is bumped past even with no tag and no claim: ' + String(r.from_the_base_file));
assert.equal(r.carries_at_nine, 'v37.0', 'v36.9 is followed by v37.0, not v36.10: ' + r.carries_at_nine);
assert.equal(r.empty_starts_the_ledger, 'v36.3', 'an empty ledger starts where main said it starts: ' + r.empty_starts_the_ledger);

// the refusal that saves a lane from cutting over a published version
assert.match(r.refusal, /^code 2: ABORT/, 'a version whose tag exists refuses the claim: ' + r.refusal);
assert.match(r.refusal, /v36\.2 already has a tag/, 'and says which version and why: ' + r.refusal);

console.log('round 12919: the version rides on the round claim, and a version once claimed is never handed out again');
