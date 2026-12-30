// Round 8565 (worker 4, from main). Three landings tonight were killed at the caller's shell timeout and printed nothing at all -
// each time the lane had to reconstruct what happened from git. The cause is not the kill: a pipe makes Python's stdout
// block-buffered, so a process killed with SIGKILL never flushes what it printed. This starts land.py with its output on a pipe,
// kills it mid-landing, and requires the identifiers to have arrived before the kill.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

const root = path.join(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'land8565-'));
const msg = path.join(tmp, 'msg.txt');
const title = path.join(tmp, 'title.txt');
const body = path.join(tmp, 'body.txt');
fs.writeFileSync(msg, 'Round 8565: a killed landing leaves its identifiers\n');
fs.writeFileSync(title, 'A landing killed mid-flight leaves its identifiers\n');
fs.writeFileSync(body, 'What this round does, in a sentence.\n');

const child = spawn('python3', ['scripts/land.py',
  '--branch', 'w4/8565-probe-never-lands',
  '--base', 'a'.repeat(40),
  '--message-file', msg,
  '--title-file', title,
  '--body-file', body,
  '--files', 'scripts/land.py',
  '--test', 'tests/round8565-a-killed-landing-leaves-its-identifiers.test.cjs',
  '--no-watch',
  // Round 12802 (w16): a landing has to say how its edit is re-applied, and this probe re-applies nothing - it is killed
  // before it could. Without this it is refused before the first line this guard asserts on.
  '--no-prep',
], { cwd: root, env: Object.assign({}, process.env, { VP_LAND_REEXEC: '1' }) });

let out = '';
child.stdout.on('data', (d) => { out += String(d); });
child.stderr.on('data', (d) => { out += String(d); });

setTimeout(() => { try { child.kill('SIGKILL'); } catch (e) {} }, 2500);

child.on('exit', () => {
  assert.ok(/land: starting branch w4\/8565-probe-never-lands from a{8}/.test(out),
    'the branch and the base are printed before the slow half: ' + JSON.stringify(out.slice(0, 400)));
  assert.ok(/land: round marker 'Round 8565: a killed landing leaves its identifiers'/.test(out),
    'and the marker line, so a lane can grep for it: ' + JSON.stringify(out.slice(0, 400)));
  assert.ok(/read git: branch w4\/8565-probe-never-lands/.test(out),
    'and where to look if this call dies: ' + JSON.stringify(out.slice(0, 400)));
  console.log('round8565: a landing killed with SIGKILL still leaves its branch, its base and its round marker');
});
