// Round 8688: a test file that does not parse is a red in the suite, and nothing in the landing flow noticed.
//
// It happened on 2026-12-15: a patch module carried a whole test file inside a Python string, one text.split('\n') had
// its \n turned into a real newline, and the corrupted file went to main. The gate parsed index.html and never looked
// at the test file being changed; the suite went red for a reason nobody could see in the diff, and the lane only found
// it because a later run happened to execute that one file.
//
// This parses every test file in the tree. It compiles each one without running it (vm.Script is a parse, not an
// execution), so a syntax error is named here in about half a second rather than after the push.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { spawnSync } = require('node:child_process');

const dir = path.join(__dirname, '..', 'tests');
const bad = [];
let parsed = 0;

// Round 14871 (lane queue): the gate passes the paths it is gating, and only those test files can have changed under
// it - the rest are main's, proved by CI on the push that carried them. Without the flag this parses the whole tree, which
// is what CI runs. Measured: 9488 files in about 0.9 s, against a handful in about 10 ms.
const argAt = process.argv.indexOf('--changed-file');
const changedFile = argAt > -1 ? process.argv[argAt + 1] : null;
let names;
let listed = 0;
if (changedFile) {
  const changed = fs.readFileSync(changedFile, 'utf8').split('\n').map((l) => l.trim()).filter(Boolean);
  names = changed
    .filter((p) => /^tests\/[^/]+\.(?:cjs|mjs)$/.test(p))
    .map((p) => p.slice('tests/'.length))
    .filter((n) => fs.existsSync(path.join(dir, n)))
    .sort();
  listed = names.length;
} else {
  names = fs.readdirSync(dir).sort();
}

for (const name of names) {
  if (!name.endsWith('.cjs') && !name.endsWith('.mjs')) continue;
  const file = path.join(dir, name);
  const rel = 'tests/' + name;
  if (name.endsWith('.mjs')) {
    // An ES module cannot be compiled with vm.Script; node's own parse check is the equivalent and there are few.
    const r = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
    parsed++;
    if (r.status !== 0) bad.push(rel + ': ' + (r.stderr || '').split('\n').find((l) => l.trim()) || 'does not parse');
    continue;
  }
  const src = fs.readFileSync(file, 'utf8');
  parsed++;
  try {
    new vm.Script(src, { filename: rel });
  } catch (e) {
    bad.push(rel + ': ' + String(e && e.message || e).split('\n')[0]);
  }
}

if (bad.length) {
  console.error('check-test-syntax: ' + bad.length + ' of ' + parsed + ' test file(s) do not parse:');
  for (const b of bad) console.error('  ' + b);
  process.exit(1);
}
if (changedFile) console.log('check-test-syntax: ' + parsed + ' of ' + listed + ' test file(s) in the changed set parse');
else console.log('check-test-syntax: all ' + parsed + ' test files parse');
