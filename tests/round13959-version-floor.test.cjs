#!/usr/bin/env node
// GUARD-BUDGET: 25
// Round 13959 (w4), tooling: the landing writes the version, so a round that derived its own number cannot race another lane.
//
// Three lanes lost four cycles today to one shape: a bundle round derives a version from package.json, another lane publishes that
// number before the merge, and the landing dies at the tag check. This drives put_version_in_tree - the function that writes the
// file - in a throwaway repository, and asks what the tree carries afterwards: the landing's own allocated number by default, the
// round's number only when the round declares it AND it is not behind the base and not behind the allocation, a refusal when the
// round's number is behind the base, and the untouched base case that already worked.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const LAND = path.join(ROOT, 'scripts', 'land.py');

const DRIVER = String.raw`
import importlib.util, io, json, os, subprocess, sys, tempfile

LAND, ROOT = sys.argv[1], sys.argv[2]
spec = importlib.util.spec_from_file_location('land', LAND)
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)

def repo(base_version, tree_version):
    d = tempfile.mkdtemp(prefix='round-version-floor-')
    git = lambda *a: subprocess.run(['git'] + list(a), cwd=d, capture_output=True, text=True)
    git('init', '-q'); git('config', 'user.email', 'g@example.invalid'); git('config', 'user.name', 'g')
    with open(os.path.join(d, 'package.json'), 'w') as fh:
        fh.write('{\n  "name": "vp",\n  "version": "%s"\n}\n' % base_version)
    git('add', '-A'); git('commit', '-qm', 'base')
    base = git('rev-parse', 'HEAD').stdout.strip()
    with open(os.path.join(d, 'package.json'), 'w') as fh:
        fh.write('{\n  "name": "vp",\n  "version": "%s"\n}\n' % tree_version)
    return d, base

def drive(base_version, tree_version, claimed, keeps):
    d, base = repo(base_version, tree_version)
    land._CLAIMED_VERSION = claimed
    land._ALLOCATED_VERSION = claimed
    # Round 14830 (w13): the real tags_on_origin returns a SET, and this stub returned a list - so the derivation's
    # set union threw TypeError inside the product code and five of this guard's six checks failed for a reason the
    # round under test had nothing to do with. A stub answers with the shape the function answers with.
    land.tags_on_origin = lambda root: {v for v in ['v' + base_version.rsplit('.', 1)[0]] if v != claimed}
    # Round 14951 (w13) made the write read the claimed versions as well as the tags, so this driver has to answer that
    # question too: without a stub the real refs/versions/* on origin are read, the write bumps past the fixture's 71.5 to
    # whatever the repository has reached (170.5.0 when this was measured), and every case below fails on a number the guard
    # never chose. A stub answers with the shape the function answers with - a set, empty for this fixture.
    land.versions_claimed = lambda tok: set()
    if hasattr(land, '_KEEPS_ROUND_VERSION'):
        land._KEEPS_ROUND_VERSION = keeps
    elif keeps:
        return {'error': 'no --declare-version: the landing has no way to keep a round\'s own number'}
    buf, old = io.StringIO(), sys.stdout
    sys.stdout = buf
    err = None
    value = None
    try:
        value = land.put_version_in_tree(d, base)
    except SystemExit as e:
        err = 'exit %s' % (e.code,)
    except Exception as e:
        err = '%s: %s' % (type(e).__name__, e)
    finally:
        sys.stdout = old
    have = None
    try:
        with open(os.path.join(d, 'package.json')) as fh:
            have = json.load(fh).get('version')
    except Exception:
        pass
    subprocess.run(['rm', '-rf', d])
    return {'value': value, 'have': have, 'error': err, 'said': buf.getvalue()}

out = {}
out['round_number_by_default'] = drive('71.4.0', '71.9.0', 'v71.5', False)
out['declared_and_ahead'] = drive('71.4.0', '71.9.0', 'v71.5', True)
out['declared_behind_base'] = drive('71.4.0', '71.2.0', 'v71.5', True)
out['declared_below_allocation'] = drive('71.4.0', '71.6.0', 'v71.9', True)
out['carries_its_base'] = drive('71.4.0', '71.4.0', 'v71.5', False)
help_run = subprocess.run(['python3', LAND, '--help'], capture_output=True, text=True, cwd=ROOT)
out['help_has_flag'] = '--declare-version' in (help_run.stdout + help_run.stderr)
print(json.dumps(out))
`;

const run = spawnSync('python3', ['-B', '-c', DRIVER, LAND, ROOT], { cwd: ROOT, encoding: 'utf8', timeout: 90000 });
if (run.status !== 0) {
  console.log('FAIL the version write could not be driven :: ' + ((run.stderr || '') + (run.stdout || '')).split('\n').filter(Boolean).slice(-3).join(' | '));
  process.exit(1);
}
// A land.py child that is waiting for the lock prints its own lines to this process's stdout, and under a loaded pool that is the
// last line the driver sees. The driver's answer is the last line that is an object, so find it instead of trusting the last line.
const r = JSON.parse(run.stdout.trim().split('\n').filter((l) => l.trim().startsWith('{')).pop());
let failed = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); } };

check('a round that set its own number gets the landing\'s, so two lanes cannot derive the same one', () => {
  assert.equal(r.round_number_by_default.error, null, 'the write threw: ' + r.round_number_by_default.error);
  assert.equal(r.round_number_by_default.have, '71.5.0', 'the tree carries ' + r.round_number_by_default.have + ' after the landing wrote');
  assert.equal(r.round_number_by_default.value, 'package.json', 'the function reported ' + JSON.stringify(r.round_number_by_default.value));
});

check('a number the round declares and that is not behind the allocation is kept', () => {
  assert.equal(r.declared_and_ahead.error, null, 'the write threw: ' + r.declared_and_ahead.error);
  assert.equal(r.declared_and_ahead.have, '71.9.0', 'the tree carries ' + r.declared_and_ahead.have + ', so the declared number was lost');
  assert.equal(r.declared_and_ahead.value, null, 'the function reported ' + JSON.stringify(r.declared_and_ahead.value));
});

check('a declared number behind the base is refused, naming both numbers', () => {
  assert.match(String(r.declared_behind_base.error), /exit 6/, 'it was not refused: ' + r.declared_behind_base.error);
  assert.equal(r.declared_behind_base.have, '71.2.0', 'the refused round\'s file was written to ' + r.declared_behind_base.have);
  assert.match(r.declared_behind_base.said, /71\.2\.0/, 'the refusal does not name the round\'s version');
  assert.match(r.declared_behind_base.said, /71\.4\.0/, 'the refusal does not name the base\'s version');
});

check('a declared number under the allocated one loses to the allocation', () => {
  assert.equal(r.declared_below_allocation.error, null, 'the write threw: ' + r.declared_below_allocation.error);
  assert.equal(r.declared_below_allocation.have, '71.9.0', 'the tree carries ' + r.declared_below_allocation.have + ', not the allocated number');
});

check('a tree that still carries its base gets the landing\'s number', () => {
  assert.equal(r.carries_its_base.error, null, 'the write threw: ' + r.carries_its_base.error);
  assert.equal(r.carries_its_base.have, '71.5.0', 'the tree carries ' + r.carries_its_base.have);
});

check('the flag that keeps a round\'s number exists on the command line', () => {
  assert.equal(r.help_has_flag, true, 'land.py --help does not offer --declare-version');
});

if (failed) { console.log('FAILED ' + failed + ' check(s)'); process.exit(1); }
