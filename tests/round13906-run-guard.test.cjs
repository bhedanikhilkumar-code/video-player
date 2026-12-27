#!/usr/bin/env node
// GUARD-BUDGET: 30
// Round 13906 (w4), tooling: one guard runs through the landing's own runner and env, and its output is kept.
//
// Two windows were lost to "standalone green, landing red": the landing's runner is not a bare `node tests/x.test.cjs` (guard_env
// turns git's auto-gc off), and a guard red inside a landing printed "could not be read" with nothing to open. This drives the real
// CLI, so the answer comes from what the process did: its exit status, the file it named, and what the guard itself saw.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { spawnSync } = require('node:child_process');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const tree = fs.mkdtempSync(path.join(os.tmpdir(), 'round-runguard-'));
fs.mkdirSync(path.join(tree, 'tests'), { recursive: true });
// the fixture reads the runner's own env through git, prints it, writes a line to stderr and fails with 3
fs.writeFileSync(path.join(tree, 'tests', 'fixture.test.cjs'), [
  'const { execSync } = require("node:child_process");',
  'let gc = "none";',
  'try { gc = execSync("git config --get gc.auto", { cwd: process.cwd() }).toString().trim() || "none"; } catch (e) { gc = "none"; }',
  'console.log("gc.auto=" + gc);',
  'console.error("the fixture failed on purpose");',
  'process.exit(3);',
  '',
].join('\n'));

const env = Object.assign({}, process.env, { VP_REPO_DIR: tree });
delete env.VP_GATE_CMD;
const cli = spawnSync('python3', [path.join(ROOT, 'scripts', 'land.py'), '--run-guard', 'tests/fixture.test.cjs'],
  { cwd: tree, encoding: 'utf8', env, timeout: 60000 });
const said = (cli.stdout || '') + (cli.stderr || '');
const named = (said.match(/its output is (\S+)/) || [])[1] || '';
const kept = named && fs.existsSync(named) ? fs.readFileSync(named, 'utf8') : '';
// and what a bare node run sees, so the comparison below is not vacuous. The control strips the runner's own GIT_CONFIG_* entries:
// inside a landing they are already in process.env, and a control that inherits them says gc.auto=0 for both runs - which is what
// happened on 13906's first attempt at 19:12, where this guard failed in the landing's pool and the landing aborted.
const bareEnv = Object.assign({}, process.env);
for (const k of Object.keys(bareEnv)) if (k.startsWith('GIT_CONFIG_')) delete bareEnv[k];
const bare = spawnSync('node', ['tests/fixture.test.cjs'], { cwd: tree, encoding: 'utf8', env: bareEnv, timeout: 60000 });

let failed = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); } };

check('--run-guard exits with the guard\'s own status', () => {
  assert.equal(cli.status, 3, 'the CLI exited ' + cli.status + ' for a guard that exits 3: ' + said.slice(-300));
});

check('the guard\'s output is kept in a file the message names', () => {
  assert.ok(named, 'the message named no output file: ' + said.slice(-300));
  assert.ok(kept.includes('the fixture failed on purpose'), 'the kept file does not hold what the guard printed: ' + JSON.stringify(kept.slice(0, 200)));
  assert.ok(said.includes('the fixture failed on purpose'), 'the message did not show the guard\'s last lines');
});

check('it runs in the landing\'s env, not a bare node one', () => {
  assert.match(kept, /gc\.auto=0/, 'the guard saw gc.auto=0 only in a landing, and this run did not give it: ' + JSON.stringify(kept.slice(0, 200)));
  assert.doesNotMatch(bare.stdout, /gc\.auto=0/, 'a bare node run already sees gc.auto=0, so this case proves nothing');
});

spawnSync('rm', ['-rf', tree]);
if (failed) { console.log('FAILED ' + failed + ' check(s)'); process.exit(1); }
