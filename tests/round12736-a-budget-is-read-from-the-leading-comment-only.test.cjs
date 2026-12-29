// GUARD-BUDGET: 5 s - this guard spawns the reader three times and finishes in about 0.6 s.
//
// Round 12736 (w4): a guard's budget is declared in its leading comment block, and a declaration inside a string is not one.
//
// My own 12734 aborted on this: round8519 writes a fixture whose source carries a budget of one tenth of a second inside
// a string literal, guard_budget searched the whole file, read the fixture's declaration as the guard's own, and held a
// guard that takes 0.6 s to 0.1 s - so the landing refused to sample it and the round died with the lock held. The
// budget lives in the comment block above the code, and that is the only place the reader looks now.
//
// This guard's own source builds each fixture declaration from two pieces, so a reader that greps the whole file finds
// nothing here to mistake for this guard's budget - the only declaration in this file is the line at the top.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(ROOT, 'scripts', 'land.py');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'budget-'));

// The reader, driven on sources the way a guard on disk would look. The third case is the one that must still work: a
// guard with no declaration gets the default, which is what most guards are.
function budget(src) {
  const file = path.join(tmp, 'probe.cjs');
  fs.writeFileSync(file, src);
  const script = [
    'import importlib.util, json, sys',
    'spec = importlib.util.spec_from_file_location("land", ' + JSON.stringify(LAND) + ')',
    'land = importlib.util.module_from_spec(spec); spec.loader.exec_module(land)',
    'src = open(sys.argv[1], encoding="utf-8").read()',
    'print(json.dumps({"budget": land.guard_budget(src), "default": land.guard_budget("")}))',
  ].join('\n');
  const run = spawnSync('python3', ['-c', script, file], {
    cwd: ROOT, encoding: 'utf8', timeout: 60000,
    env: Object.assign({}, process.env, { PYTHONDONTWRITEBYTECODE: '1' }),
  });
  const line = String(run.stdout || '').trim().split('\n').pop();
  assert.ok(line && line.startsWith('{'), 'the reader should answer: ' + (String(run.stdout) + String(run.stderr)).slice(-400));
  return JSON.parse(line);
}

const KEY = 'GUARD-' + 'BUDGET: ';

// 1. a budget that only appears inside a string literal is not the guard's declaration
const insideString = budget([
  "const fs = require('node:fs');",
  "const path = require('node:path');",
  "// this guard writes a slow fixture for the sweep to sample",
  "fs.writeFileSync(path.join(__dirname, 'c-is-slow.test.cjs'),",
  '  ' + JSON.stringify('// ' + KEY + '0.1 s - the fixture declares a budget it will miss on purpose') + ');',
  "console.log('the fixture was written');",
  '',
].join('\n'));
assert.equal(insideString.budget, insideString.default,
  'a budget inside a string must not be read as the guard\'s own, got ' + insideString.budget);

// 2. the case that must still work: a declaration in the leading comment block is the guard's budget
const declared = budget([
  '// ' + KEY + '60 s - this guard launches a browser twice and takes about 17 s alone.',
  '// The sweep runs six at once on one CPU, so it needs the margin.',
  "const assert = require('node:assert/strict');",
  "console.log('the guard ran');",
  '',
].join('\n'));
assert.equal(declared.budget, 60, 'a leading declaration is the budget, got ' + declared.budget);

// 3. a guard that declares nothing gets the default, which is most guards
const silent = budget([
  "const assert = require('node:assert/strict');",
  '// ' + KEY + '1 s - a comment after the code is not the declaration',
  "console.log('the guard ran');",
  '',
].join('\n'));
assert.equal(silent.budget, silent.default,
  'a declaration after the code is not the guard\'s declaration, got ' + silent.budget);

fs.rmSync(tmp, { recursive: true, force: true });
console.log('round 12736: a budget is read from the leading comment block, and a string that looks like one is ignored');
