#!/usr/bin/env node
// GUARD-BUDGET: 25
// Round 14173 (w4), tooling: a round may commit its work as several small commits under one gate, one sample and one merge.
//
// main's lever, and the user's own rule from 2026-11-20: every function split into small pieces, each piece its own descriptive
// commit. The landing is the only place that can do it without a second gate, a second sample and a second merge, so a round
// carries a plan - a list of {message_file, files} - and the commit loop that has always chained one commit per round now chains
// one commit per entry.
//
// This drives the functions the commit loop consumes: read_commit_plan, which reads and caps the plan, and commit_plan_steps,
// which turns it into the (message, additions, deletions) steps the loop commits in order. It asserts the pieces are real - three
// steps, each carrying its own message and only its own files, the ledger on the last - that a one-commit plan is accepted, and
// that the three plans that would commit the wrong thing are refused by name: a file in two commits, a file the landing was not
// given, and a message file that does not exist.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const LAND = path.join(ROOT, 'scripts', 'land.py');
const TMP = fs.mkdtempSync('/tmp/mcguard-');

const msg = (name, line) => { const p = path.join(TMP, name); fs.writeFileSync(p, line + '\n\nbody for ' + name + '\n'); return p; };
const M1 = msg('m1.txt', 'one: the readme piece');
const M2 = msg('m2.txt', 'two: the security piece');
const M3 = msg('m3.txt', 'three: the lane note piece');
const plan = (entries) => { const p = path.join(TMP, 'plan-' + Math.random().toString(36).slice(2) + '.json'); fs.writeFileSync(p, JSON.stringify(entries)); return p; };

const GIVEN = ['README.md', 'SECURITY.md', 'docs/lane-notes/ci.md', 'rounds/NUMBERS.md'];

const DRIVER = String.raw`
import importlib.util, json, sys

spec = importlib.util.spec_from_file_location('land', sys.argv[1])
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)

given = json.loads(sys.argv[2])
cases = json.loads(sys.argv[3])
out = {'has_plan': hasattr(land, 'commit_plan_steps'), 'has_read': hasattr(land, 'read_commit_plan'), 'cases': []}
for name, plan_path in cases:
    row = {'name': name}
    try:
        if name == 'three':
            steps = land.commit_plan_steps(land.read_commit_plan(plan_path), given, [], sys.argv[4], 'LEDGERTEXT')
            row['steps'] = [[m[0], [a['path'] for a in add], d] for m, add, d in steps]
        elif name == 'one':
            steps = land.commit_plan_steps(land.read_commit_plan(plan_path), given, [], sys.argv[4], 'LEDGERTEXT')
            row['steps'] = [[m[0], [a['path'] for a in add], d] for m, add, d in steps]
        else:
            land.commit_plan_steps(land.read_commit_plan(plan_path), given, [], sys.argv[4], None)
            row['steps'] = 'NOT REFUSED'
    except SystemExit as e:
        row['code'] = e.code
    out['cases'].append(row)
print(json.dumps(out))
`;

const cases = [
  ['three', plan([{ message_file: M1, files: ['README.md'] }, { message_file: M2, files: ['SECURITY.md'] }, { message_file: M3, files: ['docs/lane-notes/ci.md'] }])],
  ['one', plan([{ message_file: M1, files: ['README.md', 'SECURITY.md', 'docs/lane-notes/ci.md'] }])],
  ['overlap', plan([{ message_file: M1, files: ['README.md'] }, { message_file: M2, files: ['README.md', 'SECURITY.md'] }])],
  ['not-given', plan([{ message_file: M1, files: ['index.html'] }])],
  ['no-message', plan([{ message_file: path.join(TMP, 'absent.txt'), files: ['README.md'] }])],
];

const r = spawnSync('python3', ['-c', DRIVER, LAND, JSON.stringify(GIVEN), JSON.stringify(cases), ROOT], { encoding: 'utf8', timeout: 90000 });
let out;
try { out = JSON.parse((r.stdout || '').split('\n').map((l) => l.trim()).filter((l) => l.startsWith('{')).pop()); } catch (e) {
  console.error('the driver printed no verdict:\n' + (r.stdout || '') + (r.stderr || ''));
  process.exit(1);
}
assert.equal(out.has_plan, true, 'land.py has no commit plan: a round cannot commit its work as several commits');
assert.equal(out.has_read, true, 'land.py cannot read a commit plan from a file');
const by = Object.fromEntries(out.cases.map((c) => [c.name, c]));

// A. Three commits, three messages, each only its own files, and the ledger on the last one.
assert.equal(by.three.steps.length, 3, 'a three-commit plan produced ' + JSON.stringify(by.three));
assert.deepEqual(by.three.steps.map((s) => s[0]), ['one: the readme piece', 'two: the security piece', 'three: the lane note piece'],
  'the commits do not each carry their own message: ' + JSON.stringify(by.three.steps));
assert.deepEqual(by.three.steps.map((s) => s[1]), [['README.md'], ['SECURITY.md'], ['docs/lane-notes/ci.md', 'rounds/NUMBERS.md']],
  'the commits do not carry their own files with the ledger on the last: ' + JSON.stringify(by.three.steps));

// B. The case where it ACCEPTS a plan that is one commit: a round that does not split still lands, as it always has.
assert.equal(by.one.steps.length, 1, 'a one-commit plan was not accepted as one commit: ' + JSON.stringify(by.one));

// C. The three plans that would commit the wrong thing are refused, and each says which one it is.
assert.equal(by.overlap.code, 2, 'a file in two commits was not refused: ' + JSON.stringify(by.overlap));
assert.equal(by['not-given'].code, 2, 'a file the landing was not given was not refused: ' + JSON.stringify(by['not-given']));
assert.equal(by['no-message'].code, 2, 'a missing message file was not refused: ' + JSON.stringify(by['no-message']));

console.log('PASS a three-commit plan becomes three commits, each with its own message and only its own files');
console.log('PASS the ledger rides with the last commit, so the record lands with the work');
console.log('PASS a one-commit plan is accepted as the single commit a round has always been');
console.log('PASS a file named by two commits is refused, because the first would carry the second one\'s work');
console.log('PASS a file the landing was not given is refused');
console.log('PASS a commit whose message file does not exist is refused');
