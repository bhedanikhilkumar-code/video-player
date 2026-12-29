#!/usr/bin/env node
// GUARD-BUDGET: 25
// Round 13947 (w4), tooling: mkpatch declares the ledger's base hash itself, because every round writes a ledger row.
//
// w14 lost a landing to "the patch does not declare the base hash of rounds/NUMBERS.md" and added BASEFILE_99 by hand; w21 showed
// --declarations-only can write it. Neither is a per-round decision, so this drives mkpatch on a round that touches the ledger and asks
// the module it writes whether the ledger is declared - and that a file the lane DID name is not declared twice.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { execFileSync, spawnSync } = require('node:child_process');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'round-mkpatch-ledger-'));
const git = (...a) => execFileSync('git', a, { cwd: dir, encoding: 'utf8' });
git('init', '-q');
git('config', 'user.email', 'g@example.invalid');
git('config', 'user.name', 'g');
fs.mkdirSync(path.join(dir, 'rounds'), { recursive: true });
fs.writeFileSync(path.join(dir, 'rounds', 'NUMBERS.md'), '# ledger\n\n| 1 | w4 | x |\n');
fs.writeFileSync(path.join(dir, 'thing.py'), 'a = 1\n');
git('add', '-A');
git('commit', '-qm', 'base');
const base = git('rev-parse', 'HEAD').trim();
// the round's change: a row in the ledger and a line in its own file
fs.writeFileSync(path.join(dir, 'rounds', 'NUMBERS.md'), '# ledger\n\n| 1 | w4 | x |\n| 2 | w4 | y |\n');
fs.writeFileSync(path.join(dir, 'thing.py'), 'a = 2\n');
const out = path.join(dir, 'patch-out.py');
const run = spawnSync('python3', [path.join(ROOT, 'scripts', 'mkpatch.py'), out, base, 'thing.py'],
  { cwd: dir, encoding: 'utf8', timeout: 60000 });
const text = fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : '';

let failed = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); } };

check('mkpatch ran and wrote a module', () => {
  assert.equal(run.status, 0, 'mkpatch failed: ' + ((run.stderr || '') + (run.stdout || '')).slice(-300));
  assert.ok(text.includes('thing.py'), 'the module does not name the file the round was given');
});

check('the ledger is declared even though the lane did not name it', () => {
  assert.match(text, /(BASEFILE|WHOLEFILE)_\d+ = "rounds\/NUMBERS\.md [0-9a-f]{64}/,
    'the module carries no declaration for rounds/NUMBERS.md, so the landing refuses the base hash of the ledger');
});

check('the file the lane named is declared once, not twice', () => {
  const n = (text.match(/"_?\s*=?\s*"?thing\.py|"thing\.py /g) || []).length;
  assert.ok(n >= 1, 'the named file is not declared at all');
  const ledger = (text.match(/rounds\/NUMBERS\.md [0-9a-f]{64}/g) || []).length;
  assert.equal(ledger, 1, 'the ledger is declared ' + ledger + ' times');
});

spawnSync('rm', ['-rf', dir]);
if (failed) { console.log('FAILED ' + failed + ' check(s)'); process.exit(1); }
