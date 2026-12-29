#!/usr/bin/env node
// GUARD-BUDGET: 25
// Round 13930 (w4), tooling: a number with no claim ref is refused, a comma-joined --files is refused by name.
//
// w8 landed a number it took from a listing and never claimed, and two lanes worked it. claim_check() refused a number another lane
// holds and returned silently when there was no claim at all - the case that cost the window. This drives claim_check itself, and the
// CLI for the --files shape, so both answers come from the code that runs at a landing.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { spawnSync } = require('node:child_process');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));

const HARNESS = String.raw`
import importlib.util, io, json, os, sys, contextlib
ROOT = sys.argv[1]
spec = importlib.util.spec_from_file_location('land', os.path.join(ROOT, 'scripts', 'land.py'))
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)

land.ledger_row = lambda root, number: None

def drive(claims, taken=None):
    land.claims_now = lambda tok: claims
    # Round 13930 (w4): a number that is already on origin/main has no claim by design, so the missing-claim refusal must not
    # fire for it - a re-land, a resume and a probe all drive numbers that landed days ago.
    land.taken_round_number = lambda root, number, git=None: taken
    buf = io.StringIO()
    out = {'stopped': False, 'code': None, 'said': ''}
    try:
        with contextlib.redirect_stdout(buf):
            land.claim_check('/tmp', 'tok', '13930', 'w4')
    except SystemExit as e:
        out['stopped'] = True
        out['code'] = e.code
    out['said'] = buf.getvalue()
    return out

print(json.dumps({
    'none': drive({}),
    'other': drive({'13930': {'message': 'number 13930 claimed 2026-12-24T11:00:00Z by w8 - another lane', 'age': 60}}),
    'own': drive({'13930': {'message': 'number 13930 claimed 2026-12-24T11:00:00Z by w4 - mine', 'age': 60}}),
    'onmain': drive({}, ('deadbeefcafe', 'Round 13930 (w4): already landed')),
}))
`;
const run = spawnSync('python3', ['-c', HARNESS, ROOT], { cwd: ROOT, encoding: 'utf8', timeout: 60000 });
if (run.status !== 0) {
  console.log('FAIL claim_check could not be driven :: ' + ((run.stderr || '') + (run.stdout || '')).split('\n').slice(-4).join(' | '));
  process.exit(1);
}
const r = JSON.parse(run.stdout.trim().split('\n').pop());
const cli = spawnSync('python3', [path.join(ROOT, 'scripts', 'land.py'), '--files', 'a.py,b.py,c.py', '--branch', 'w4/x'],
  { cwd: ROOT, encoding: 'utf8', timeout: 60000 });
const cliSaid = (cli.stdout || '') + (cli.stderr || '');

let failed = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); } };

check('a number with no claim ref is refused, and the refusal says how to claim it', () => {
  assert.equal(r.none.stopped, true, 'a number nobody claimed was allowed through: ' + r.none.said.trim());
  assert.notEqual(r.none.code, 0, 'the refusal exited 0');
  assert.match(r.none.said, /has no claim ref/, 'the sentence does not say the claim is missing: ' + r.none.said.trim());
  assert.match(r.none.said, /--claim 13930 --lane w4/, 'the sentence does not say how to claim it: ' + r.none.said.trim());
});

check('a claim another lane holds is still refused, and names the lane', () => {
  assert.equal(r.other.stopped, true, 'another lane\'s claim was allowed through');
  assert.match(r.other.said, /claimed by w8/, 'the refusal does not name the holder: ' + r.other.said.trim());
  assert.match(r.other.said, /Claim it again under the lane you will land with/,
    'the refusal does not say the way out, so the lane breaks the claim and loses the number: ' + r.other.said.trim());
});

check('a number that is already on main needs no claim, because it cannot have one', () => {
  assert.equal(r.onmain.stopped, false, 'a re-land of a number already on main was refused for a missing claim: ' + r.onmain.said.trim());
});

check('this lane\'s own claim still passes', () => {
  assert.equal(r.own.stopped, false, 'a lane was refused its own claim: ' + r.own.said.trim());
});

check('a comma-joined --files is refused by name, not silently accepted', () => {
  assert.equal(cli.status, 2, 'the CLI accepted a comma-joined --files (exit ' + cli.status + ')');
  assert.match(cliSaid, /comma-joined path/, 'the refusal does not say what arrived: ' + cliSaid.slice(-300));
  assert.match(cliSaid, /a\.py,b\.py,c\.py/, 'the refusal does not quote the path it saw: ' + cliSaid.slice(-300));
});
if (failed) { console.log('FAILED ' + failed + ' check(s)'); process.exit(1); }
