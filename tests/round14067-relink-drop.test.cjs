#!/usr/bin/env node
// GUARD-BUDGET: 20
// Round 14067 (w4), tooling: a bundle the relink renamed is not a file the landing dropped.
//
// main's find, from w12's 14032: the merge-conflict path re-applies the round, the re-apply relinks the bundle, and the commit
// then carries app-1.<new>.js while the plan named app-1.<old>.js. absent_paths() reported the round's own bundle as missing and
// a correct landing aborted. This drives absent_paths - the check the post-commit step calls - with the renamed bundle, with a
// file that is really missing, and with the ACCEPT case where everything the plan named is in the commit.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const LAND = path.join(ROOT, 'scripts', 'land.py');

const DRIVER = String.raw`
import importlib.util, json, sys

spec = importlib.util.spec_from_file_location('land', sys.argv[1])
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)

out = {'has_helper': hasattr(land, 'relinked_away') and hasattr(land, 'absent_paths')}
if out['has_helper']:
    tree = ['index.html', 'app-1.9bd47c391c.js', 'app-2.7d336c41a8.js', 'rounds/NUMBERS.md']
    out['relinked'] = land.absent_paths(tree, ['index.html', 'app-1.2bbcaa381c.js', 'rounds/NUMBERS.md'])
    out['really_missing'] = land.absent_paths(tree, ['index.html', 'docs/gone.md'])
    out['all_present'] = land.absent_paths(tree, ['index.html', 'app-1.9bd47c391c.js'])
    out['renamed_other_slot'] = land.absent_paths(tree, ['app-3.aaaaaaaaaa.js'])
    out['deleted_ok'] = land.absent_paths(tree, ['app-1.2bbcaa381c.js'], ['app-1.2bbcaa381c.js'])
else:
    out.update({'relinked': None, 'really_missing': None, 'all_present': None,
                'renamed_other_slot': None, 'deleted_ok': None})
print(json.dumps(out))
`;

const run = spawnSync('python3', ['-B', '-c', DRIVER, LAND], { cwd: ROOT, encoding: 'utf8', timeout: 60000 });
if (run.status !== 0) {
  console.log('FAIL the post-commit check could not be driven :: ' + ((run.stderr || '') + (run.stdout || '')).split('\n').filter(Boolean).slice(-3).join(' | '));
  process.exit(1);
}
const r = JSON.parse(run.stdout.trim().split('\n').filter((l) => l.trim().startsWith('{')).pop());
let failed = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); } };

check('a bundle the relink renamed is not a dropped file', () => {
  assert.equal(r.has_helper, true, 'the landing has no relinked_away');
  assert.deepEqual(r.relinked, [], 'it still calls the round\'s own bundle missing: ' + JSON.stringify(r.relinked));
});

check('a file that is really missing is still named', () => {
  assert.deepEqual(r.really_missing, ['docs/gone.md'], 'it answered ' + JSON.stringify(r.really_missing));
});

check('a bundle under another slot is still named', () => {
  assert.deepEqual(r.renamed_other_slot, ['app-3.aaaaaaaaaa.js'], 'it answered ' + JSON.stringify(r.renamed_other_slot));
});

check('a commit that carries everything the plan named ACCEPTS', () => {
  assert.deepEqual(r.all_present, [], 'it answered ' + JSON.stringify(r.all_present));
});

check('a path the round deletes is not missing', () => {
  assert.deepEqual(r.deleted_ok, [], 'it answered ' + JSON.stringify(r.deleted_ok));
});

if (failed) { console.log('FAILED ' + failed + ' check(s)'); process.exit(1); }
