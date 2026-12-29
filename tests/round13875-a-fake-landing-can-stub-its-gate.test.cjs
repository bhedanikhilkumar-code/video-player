// Round 13875 (worker 5): a fake landing may name its own gate, and a real one may not.
//
// Round 13162's guard drives two whole landings to prove that a finish samples and records - something the gate has nothing
// to do with - and pays the gate's twenty seconds twice for it. There was no way to stub that gate: written into the fixture
// tree it is an undeclared change the sampled guards refuse, and committed on top of origin/main the base stops being
// origin/main and land.py refuses the landing before the gate runs. So the command comes from the environment instead, and
// only for a landing whose API is stubbed too: a real landing that named a stub would be skipping the gate, which is the one
// thing the gate exists to prevent.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { fixtureRepo } = require('./fixture-repo.cjs');

const ROOT = path.resolve(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'r13853-'));
const msg = path.join(dir, 'm.txt'), title = path.join(dir, 't.txt'), body = path.join(dir, 'b.txt');
const mod = path.join(dir, 'mod.py'), stub = path.join(dir, 'stub-gate.sh');
fs.writeFileSync(msg, 'Round 99531 (w5): a fake landing with a stub gate\n');
fs.writeFileSync(title, 'Round 99531 (w5): a fake landing with a stub gate\n');
fs.writeFileSync(body, 'probe\n');
fs.writeFileSync(stub, '#!/bin/sh\nprintf "prepush-check: OK stub gate from the environment\\n"\nexit 0\n');

// 1. With the API stubbed and VP_GATE_CMD set, the stub is the gate - and the real one never runs.
{
  const fx = fixtureRepo();
  try {
    fs.mkdirSync(path.join(fx.dir, 'docs'), { recursive: true });
    fs.writeFileSync(path.join(fx.dir, 'docs', 'probe-gate.js'), 'window.GATE = 1;\n');
    execFileSync('python3', ['scripts/mkpatch.py', mod, fx.head, 'docs/probe-gate.js', 'rounds/NUMBERS.md'], { cwd: fx.dir });
    const out = fx.run(['--branch', 'w5/99531-stub', '--base', fx.head, '--lane', 'w5', '--tooling',
      '--message-file', msg, '--title-file', title, '--body-file', body,
      '--files', 'docs/probe-gate.js', 'rounds/NUMBERS.md', '--patch', mod, '--no-prep', '--gate-only',
      '--gate-report', path.join(dir, 'g.json')], { env: { ...fx.env, VP_GATE_CMD: stub } });
    const said = String(out.stdout || '') + String(out.stderr || '');
    assert.match(said, /stub gate from the environment/, 'the gate the environment named is the one that ran: ' + said.slice(-600));
    assert.doesNotMatch(said, /ignored \d+ path\(s\) under node_modules/,
      'and the repo\'s own gate did not run beside it: ' + said.slice(-600));
  } finally {
    try { fx.cleanup(); } catch (e) { /* already gone */ }
  }
}

// 2. Without the stubbed API, the same variable is a refusal: a real landing cannot name its own gate.
{
  const fx = fixtureRepo();
  try {
    const env = { ...fx.env, VP_GATE_CMD: stub };
    delete env.VP_LAND_API_STUB;
    const out = fx.run(['--branch', 'w5/99531-real', '--base', fx.head, '--lane', 'w5', '--tooling',
      '--message-file', msg, '--title-file', title, '--body-file', body,
      '--files', 'rounds/NUMBERS.md', '--no-prep', '--gate-only'], { env, timeout: 60000 });
    const said = String(out.stdout || '') + String(out.stderr || '');
    assert.notEqual(out.status, 0, 'a real landing that names its own gate is refused: ' + said.slice(-600));
    assert.match(said, /honoured only for a fake landing/, 'and says why: ' + said.slice(-600));
    assert.doesNotMatch(said, /stub gate from the environment/, 'and the stub never ran: ' + said.slice(-400));
  } finally {
    try { fx.cleanup(); } catch (e) { /* already gone */ }
  }
}

try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* already gone */ }
console.log('PASS a fake landing runs the gate the environment names, and a real landing that names one is refused');
