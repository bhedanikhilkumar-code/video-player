#!/usr/bin/env node
// Round 13384 (downloader lane). 18 of the 422 browser guards declare a GUARD-BUDGET and 404 run on land.py's 30 s default, and a
// guard cut at that default is not broken: the census measured two that timed out at 30 s passing in 36.6 s and 36.8 s given
// room. So the repair is a tool, not 404 hand edits - and the tool's two rules are what this guard holds: it never writes a
// declaration below the time it measured, and it refuses a guard that failed or could not finish, because neither is a budget
// question. The measurement is written beside the number, so the next reader sees what it was measured against.
const assert = require('node:assert');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.join(__dirname, '..');
const tool = path.join(root, 'scripts', 'guard-budget.py');
assert.ok(fs.existsSync(tool), 'the tool is in the tree: ' + tool);

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'round-budget-'));
const write = (name, body) => {
  const p = path.join(tmp, name);
  fs.writeFileSync(p, body);
  return p;
};
const run = (args) => spawnSync('python3', [tool, ...args], { cwd: root, encoding: 'utf8', timeout: 120000 });
const declaration = (file) => {
  const head = fs.readFileSync(file, 'utf8').split('\n').slice(0, 12).join('\n');
  const m = /GUARD-BUDGET:\s*(\d+)\s*s\s*-\s*measured\s+([0-9.]+)\s*s/.exec(head);
  return m ? { budget: Number(m[1]), measured: Number(m[2]) } : null;
};

// 1. A guard that passes gets a declaration at or above its measurement, with the measurement written beside it.
const quick = write('quick.cjs', '// a fixture that takes about two seconds\nsetTimeout(() => { console.log("PASS quick"); }, 2000);\n');
let res = run(['--write', '--today', '2026-12-22', quick]);
assert.equal(res.status, 0, 'a passing guard is written: ' + (res.stdout || '') + (res.stderr || ''));
const said = declaration(quick);
assert.ok(said, 'the declaration was written: ' + fs.readFileSync(quick, 'utf8').slice(0, 200));
assert.ok(said.budget >= said.measured, 'the declaration is never below the measurement: ' + JSON.stringify(said));
assert.ok(said.measured >= 1.5, 'and the measurement is the time it actually took: ' + JSON.stringify(said));
assert.match(fs.readFileSync(quick, 'utf8'), /measured .* alone on 2026-12-22/, 'the line records when and by what it was measured');
assert.match(fs.readFileSync(quick, 'utf8'), /scripts\/guard-budget\.py/, 'and names the tool that wrote it');

// 2. A failing guard is refused, and nothing is written.
const failing = write('failing.cjs', '// a fixture that fails\nconsole.log("FAIL failing"); process.exit(1);\n');
res = run(['--write', failing]);
assert.equal(res.status, 1, 'a failing guard is refused: ' + (res.stdout || ''));
assert.match(res.stdout, /REFUSED/, 'and says so: ' + res.stdout);
assert.ok(!declaration(failing), 'with no declaration written: ' + fs.readFileSync(failing, 'utf8'));

// 3. A guard that cannot finish inside the cap is refused rather than declared short.
const slow = write('slow.cjs', '// a fixture that outlasts the cap\nsetTimeout(() => { console.log("PASS slow"); }, 6000);\n');
res = run(['--write', '--cap', '2', slow]);
assert.equal(res.status, 1, 'a guard past the cap is refused: ' + (res.stdout || ''));
assert.match(res.stdout, /did not finish inside/, 'and says which way it failed: ' + res.stdout);
assert.ok(!declaration(slow), 'with no declaration written: ' + fs.readFileSync(slow, 'utf8'));

// 4. A guard that already declares is left alone unless --rewrite, so a pass cannot churn numbers.
const declared = write('declared.cjs', '// GUARD-BUDGET: 65 s - measured 41.0 s alone on 2026-12-20\n// a fixture that already declares\nconsole.log("PASS declared");\n');
res = run(['--write', declared]);
assert.equal(res.status, 0, 'a declared guard is not an error: ' + (res.stdout || ''));
assert.match(res.stdout, /SKIP/, 'it is skipped: ' + res.stdout);
assert.equal(declaration(declared).budget, 65, 'and its number is untouched: ' + JSON.stringify(declaration(declared)));

console.log('round13384: the budget writer declares above the measurement, records the measurement, and refuses a guard it could not measure');
