// Round 13882 (worker 5): the gate command is for this landing, not for the guards it samples.
//
// Round 13875 let a fake landing name its own gate through VP_GATE_CMD. The variable then travelled in the environment the
// sample hands its guards, so a sampled guard that drives a landing of its own stubbed ITS gate too and took a different
// path - which reads as that guard failing rather than as the fixture being wrong. This proves both halves: the landing's
// own gate is the stub, and the guard the sample ran did not see the variable at all.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { fixtureRepo } = require('./fixture-repo.cjs');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'r13882-'));
const msg = path.join(dir, 'm.txt'), title = path.join(dir, 't.txt'), body = path.join(dir, 'b.txt');
const mod = path.join(dir, 'mod.py'), stub = path.join(dir, 'stub-gate.sh');
const saw = path.join(dir, 'probe-saw.txt');
fs.writeFileSync(msg, 'Round 99532 (w5): a sampled guard does not inherit the gate command\n');
fs.writeFileSync(title, 'Round 99532 (w5): a sampled guard does not inherit the gate command\n');
fs.writeFileSync(body, 'probe\n');
fs.writeFileSync(stub, '#!/bin/sh\nprintf "prepush-check: OK stub gate from the environment\\n"\nexit 0\n');

const fx = fixtureRepo();
try {
  fs.mkdirSync(path.join(fx.dir, 'docs'), { recursive: true });
  fs.mkdirSync(path.join(fx.dir, 'tests'), { recursive: true });
  fs.writeFileSync(path.join(fx.dir, 'docs', 'probe-gate.js'), 'window.GATE = 1;\n');
  // a guard that NAMES the touched file, and writes down what it saw of the gate variable
  fs.writeFileSync(path.join(fx.dir, 'tests', 'round99-probe-gate.test.cjs'),
    '// names docs/probe-gate.js\n'
    + "const fs = require('fs');\n"
    + "fs.writeFileSync(process.env.VP_PROBE_OUT, String(process.env.VP_GATE_CMD || 'absent'));\n"
    + "console.log('probe ok');\n");
  execFileSync('python3', ['scripts/mkpatch.py', mod, fx.head, 'docs/probe-gate.js', 'rounds/NUMBERS.md'], { cwd: fx.dir });
  const run = fx.run(['--branch', 'w5/99532-a', '--base', fx.head, '--lane', 'w5', '--tooling',
    '--message-file', msg, '--title-file', title, '--body-file', body,
    '--files', 'docs/probe-gate.js', 'rounds/NUMBERS.md', '--patch', mod, '--no-prep'],
    { env: { ...fx.env, VP_GATE_CMD: stub, VP_PROBE_OUT: saw } });
  const said = String(run.stdout || '') + String(run.stderr || '');
  assert.ok(fs.existsSync(saw), 'the sample ran the guard that names the touched file: ' + said.slice(-500));
  assert.equal(fs.readFileSync(saw, 'utf8'), 'absent',
    'and the guard the sample ran did not inherit the landing gate command');
} finally {
  try { fx.cleanup(); } catch (e) { /* already gone */ }
}
try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* already gone */ }
console.log('PASS the landing runs the gate the environment names, and the guards it samples do not inherit it');
