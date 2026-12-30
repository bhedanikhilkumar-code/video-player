// GUARD-BUDGET: 15 s - one python driver, five cases, and it finishes in about 1 s.
//
// Round 12790 (w4): the page load follows the tree the gate reads, not the tree the landing started from.
//
// The stack that was refused at 14:22: land.py read the boot set from `git status` before any prep ran, so a round whose
// prep is what changes index.html decided there was no boot file and the gate refused it with "run again with --with-load".
// A single landing escaped only by accident, because the desk flow leaves the untracked bundle in the tree. The bad case is
// the one that does not refuse: a landing that never runs the page load looks exactly like one that passed it.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(ROOT, 'scripts', 'land.py');

const DRIVER = `
import importlib.util, json
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(LAND)})
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)
cases = {
    # the case that was missed: the prep produced index.html and the status read before it saw nothing
    'files_name_the_boot': land.page_load_decision(['index.html', 'app-1.aaaa1111bb.js', 'tests/x.cjs'], ''),
    # a round that touches nothing on the boot path must NOT pay for a page load
    'files_plain': land.page_load_decision(['scripts/land.py', 'docs/lane-notes/w4.md'], ''),
    # a dirty tree is still enough on its own
    'status_names_the_boot': land.page_load_decision([], ' M index.html\\n?? node_modules/'),
    # a bundle the prep left untracked
    'status_untracked_bundle': land.page_load_decision([], '?? app-1.deadbeef01.js'),
    # asked for explicitly wins whatever the tree says
    'asked': land.page_load_decision([], '', True),
}
print('RESULT ' + json.dumps(cases))
`;
const run = spawnSync('python3', ['-c', DRIVER], {
  cwd: ROOT, encoding: 'utf8', timeout: 60000,
  env: Object.assign({}, process.env, { PYTHONDONTWRITEBYTECODE: '1' }),
});
const said = String(run.stdout || '') + String(run.stderr || '');
const line = said.split('\n').filter((l) => l.startsWith('RESULT ')).pop();
assert.ok(line, 'the driver should answer: ' + said.slice(-500));
const r = JSON.parse(line.slice('RESULT '.length));

assert.equal(r.files_name_the_boot[0], true, 'a landing whose files name the boot path must run the page load, got ' + JSON.stringify(r.files_name_the_boot));
assert.match(r.files_name_the_boot[1], /boot path/, 'and must say why: ' + r.files_name_the_boot[1]);
assert.equal(r.files_plain[0], false, 'a landing that touches nothing on the boot path must not pay for the page load, got ' + JSON.stringify(r.files_plain));
assert.equal(r.status_names_the_boot[0], true, 'a dirty index.html is a boot change, got ' + JSON.stringify(r.status_names_the_boot));
assert.equal(r.status_untracked_bundle[0], true, 'an untracked app bundle is a boot change, got ' + JSON.stringify(r.status_untracked_bundle));
assert.equal(r.asked[0], true, 'an explicit ask must win, got ' + JSON.stringify(r.asked));
assert.match(r.asked[1], /asked for explicitly/, 'and must say it was asked for: ' + r.asked[1]);

console.log('round 12790: the page load is decided by the files the landing names and the tree it has, and an explicit ask still wins');
