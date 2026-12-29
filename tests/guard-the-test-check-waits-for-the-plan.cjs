// GUARD-BUDGET: 30 s
// Round 155xx (w13), from main and w10's fresh-tree abort on 9cfb886f: with --files-from-prep the --test check must wait for the plan.
// 15532 gated it on `and not files_norm`, so a landing whose --files already carried a claim or the ledger row ran the pre-prep check
// and refused a test the plan would have carried.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

assert.ok(!src.includes("files_from_prep', False) and not files_norm"),
  'the pre-prep --test check must not depend on a file list the prep has not printed yet');
assert.ok(src.includes("if getattr(args, 'files_from_prep', False):"),
  'the flag alone must decide whether the --test check waits');
assert.ok(src.includes('the --test check waits for the plan it prints'),
  'and the landing must say that it waited');
assert.ok(src.includes('normalise_files_from_prep(args)'),
  'the check that decides runs after the plan is read');
assert.ok(src.includes('neither among --files nor already in'),
  'and the refusal itself is unchanged, for a landing that names a test nothing carries');
console.log('ok - the --test check waits for the plan');
